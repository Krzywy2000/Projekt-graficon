<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/csrf.php';

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if (!in_array($method, ['GET', 'POST', 'DELETE'], true)) {
    header('Allow: GET, POST, DELETE');
    http_response_code(405);
    echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'DELETE') {
    parse_str(file_get_contents('php://input') ?: '', $deleteInput);
    if (is_array($deleteInput)) {
        $_POST = $deleteInput;
    }
}

if ($method === 'GET') {
    $publicKey = getenv('GRAFICON_VAPID_PUBLIC_KEY');
    $privateKey = getenv('GRAFICON_VAPID_PRIVATE_KEY');
    $subject = getenv('GRAFICON_VAPID_SUBJECT');
    $configured = is_string($publicKey)
        && preg_match('/\A[A-Za-z0-9_-]{80,100}\z/', $publicKey) === 1
        && is_string($privateKey)
        && preg_match('/\A[A-Za-z0-9_-]{40,60}\z/', $privateKey) === 1
        && is_string($subject)
        && preg_match('/\A(?:mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)\z/', $subject) === 1;
    session_write_close();
    echo json_encode([
        'pushAvailable' => $configured,
        'publicKey' => $configured ? $publicKey : null,
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
}

requireCsrfToken();
$userId = (int) $_SESSION['user_id'];
session_write_close();

const SERVICE_REMINDER_LEAD_OPTIONS = [15, 30, 60, 120];
const SERVICE_REMINDER_ENDPOINT_HOSTS = [
    'fcm.googleapis.com',
    'push.services.mozilla.com',
    'push.apple.com',
    'notify.windows.com',
];

function isAllowedServiceReminderEndpoint(string $endpoint): bool
{
    if (strlen($endpoint) > 2048
        || preg_match('/[\x00-\x20\x7f]/', $endpoint) === 1
        || filter_var($endpoint, FILTER_VALIDATE_URL) === false) {
        return false;
    }

    $parts = parse_url($endpoint);
    if (!is_array($parts)
        || strtolower((string) ($parts['scheme'] ?? '')) !== 'https'
        || !isset($parts['host'])
        || isset($parts['user'])
        || isset($parts['pass'])
        || (isset($parts['port']) && $parts['port'] !== 443)) {
        return false;
    }

    $host = strtolower(rtrim((string) $parts['host'], '.'));
    foreach (SERVICE_REMINDER_ENDPOINT_HOSTS as $allowedHost) {
        if ($host === $allowedHost || str_ends_with($host, '.' . $allowedHost)) {
            return true;
        }
    }

    return false;
}

if ($method === 'POST') {
    $subscriptionJson = $_POST['subscription'] ?? null;
    $leadMinutes = filter_var($_POST['lead_minutes'] ?? null, FILTER_VALIDATE_INT);
    if (!is_string($subscriptionJson)
        || !in_array($leadMinutes, SERVICE_REMINDER_LEAD_OPTIONS, true)) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowe ustawienia przypomnienia.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    try {
        $subscription = json_decode($subscriptionJson, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowa subskrypcja powiadomień.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $endpoint = is_array($subscription) ? ($subscription['endpoint'] ?? null) : null;
    $keys = is_array($subscription) ? ($subscription['keys'] ?? null) : null;
    $p256dh = is_array($keys) ? ($keys['p256dh'] ?? null) : null;
    $auth = is_array($keys) ? ($keys['auth'] ?? null) : null;
    if (!is_string($endpoint)
        || !isAllowedServiceReminderEndpoint($endpoint)
        || !is_string($p256dh)
        || preg_match('/\A[A-Za-z0-9_-]{40,120}\z/', $p256dh) !== 1
        || !is_string($auth)
        || preg_match('/\A[A-Za-z0-9_-]{16,64}\z/', $auth) !== 1) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowa subskrypcja powiadomień.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    try {
        $connection = databaseConnection();
        $query = $connection->prepare(
            'INSERT INTO service_reminder_subscriptions
                (user_id, endpoint_hash, endpoint, p256dh, auth, lead_minutes)
             VALUES
                (:user_id, :endpoint_hash, :endpoint, :p256dh, :auth, :lead_minutes)
             ON DUPLICATE KEY UPDATE
                user_id = VALUES(user_id),
                endpoint = VALUES(endpoint),
                p256dh = VALUES(p256dh),
                auth = VALUES(auth),
                lead_minutes = VALUES(lead_minutes),
                updated_at = CURRENT_TIMESTAMP'
        );
        $query->execute([
            'user_id' => $userId,
            'endpoint_hash' => hash('sha256', $endpoint),
            'endpoint' => $endpoint,
            'p256dh' => $p256dh,
            'auth' => $auth,
            'lead_minutes' => $leadMinutes,
        ]);
        echo json_encode(['success' => true], JSON_THROW_ON_ERROR);
    } catch (Throwable $exception) {
        error_log('Nie udało się zapisać subskrypcji przypomnień. Kod: ' . $exception->getCode());
        http_response_code(500);
        echo json_encode(['message' => 'Nie udało się zapisać subskrypcji powiadomień.'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

$endpointInput = $_POST['endpoint'] ?? null;
if (!is_string($endpointInput) || !isAllowedServiceReminderEndpoint($endpointInput)) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowa subskrypcja powiadomień.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $connection = databaseConnection();
    $query = $connection->prepare(
        'DELETE FROM service_reminder_subscriptions
         WHERE user_id = :user_id AND endpoint_hash = :endpoint_hash'
    );
    $query->execute([
        'user_id' => $userId,
        'endpoint_hash' => hash('sha256', $endpointInput),
    ]);
    echo json_encode(['success' => true], JSON_THROW_ON_ERROR);
} catch (Throwable $exception) {
    error_log('Nie udało się usunąć subskrypcji przypomnień. Kod: ' . $exception->getCode());
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się wyłączyć powiadomień.'], JSON_UNESCAPED_UNICODE);
}
