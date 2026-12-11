<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    echo json_encode(['message' => 'Nieprawidłowa metoda żądania.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$hasSessionBaseline = array_key_exists('vehicle_notifications_since', $_SESSION);
$sinceUtc = $_SESSION['vehicle_notifications_since'] ?? null;
$connection = null;

if (!$hasSessionBaseline) {
    try {
        $connection = databaseConnection();
        $baselineQuery = $connection->prepare('SELECT last_login_at FROM users WHERE id = :user_id LIMIT 1');
        $baselineQuery->execute(['user_id' => (int) $_SESSION['user_id']]);
        $sinceUtc = $baselineQuery->fetchColumn();

        if ($sinceUtc === false) {
            throw new RuntimeException('Nie znaleziono daty logowania użytkownika.');
        }

        $_SESSION['vehicle_notifications_since'] = $sinceUtc;
    } catch (Throwable $exception) {
        session_write_close();
        error_log('Nie udało się ustalić punktu odniesienia powiadomień. Kod: ' . $exception->getCode());
        http_response_code(500);
        echo json_encode([
            'message' => 'Nie udało się ustalić punktu odniesienia powiadomień.',
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

session_write_close();

if ($sinceUtc === null) {
    echo json_encode([
        'total' => 0,
        'notifications' => [],
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
}

if (!is_string($sinceUtc)) {
    http_response_code(500);
    echo json_encode(['message' => 'Nieprawidłowa data ostatniego logowania.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$parsedSince = DateTimeImmutable::createFromFormat(
    '!Y-m-d H:i:s',
    $sinceUtc,
    new DateTimeZone('UTC')
);

if ($parsedSince === false || $parsedSince->format('Y-m-d H:i:s') !== $sinceUtc) {
    http_response_code(500);
    echo json_encode(['message' => 'Nieprawidłowa data ostatniego logowania.'], JSON_UNESCAPED_UNICODE);
    exit;
}

const VEHICLE_NOTIFICATIONS_LIMIT = 10;

try {
    $connection = $connection ?? databaseConnection();
    $localSinceQuery = $connection->prepare(
        'SELECT CONVERT_TZ(:since_utc, \'+00:00\', @@session.time_zone)'
    );
    $localSinceQuery->execute(['since_utc' => $sinceUtc]);
    $sinceLocal = $localSinceQuery->fetchColumn();

    if (!is_string($sinceLocal) || $sinceLocal === '') {
        throw new RuntimeException('Nie udało się przeliczyć daty ostatniego logowania.');
    }

    $countQuery = $connection->prepare(
        'SELECT COUNT(*)
         FROM ztm_pojazdy_uwagi
         WHERE created_at > :since'
    );
    $countQuery->execute(['since' => $sinceLocal]);
    $total = (int) $countQuery->fetchColumn();

    $notificationsQuery = $connection->prepare(
        'SELECT n.vehicle_code, n.note,
                DATE_FORMAT(n.created_at, \'%d.%m.%Y %H:%i\') AS created_at,
                DATE_FORMAT(n.created_at, \'%Y-%m-%dT%H:%i:%s\') AS created_at_datetime,
                TRIM(CONCAT(COALESCE(u.imie, \'\'), \' \', COALESCE(u.nazwisko, \'\'))) AS author
         FROM ztm_pojazdy_uwagi AS n
         LEFT JOIN users AS u ON u.id = n.user_id
         WHERE n.created_at > :since
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT ' . VEHICLE_NOTIFICATIONS_LIMIT
    );
    $notificationsQuery->execute(['since' => $sinceLocal]);

    echo json_encode([
        'total' => $total,
        'notifications' => $notificationsQuery->fetchAll(),
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    error_log('Nie udało się pobrać powiadomień o pojazdach. Kod: ' . $exception->getCode());
    http_response_code(500);
    echo json_encode([
        'message' => 'Nie udało się pobrać powiadomień o pojazdach.',
    ], JSON_UNESCAPED_UNICODE);
}
