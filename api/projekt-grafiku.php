<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();
header('Content-Type: application/json; charset=utf-8');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function isValidMonth(string $month): bool
{
    return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) === 1;
}

function normalizeTime(mixed $value): ?string
{
    if (!is_string($value) || preg_match('/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/', $value, $matches) !== 1) {
        return null;
    }

    return "{$matches[1]}:{$matches[2]}";
}

if (!isset($_SESSION['user_id'])) {
    respond(401, ['message' => 'Wymagane logowanie.']);
}

try {
    $connection = databaseConnection();
    $userId = $_SESSION['user_id'];
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        if (isset($_GET['all'])) {
            $all = $connection->prepare(
                'SELECT service_date, company, TIME_FORMAT(start_time, \'%H:%i\') AS start_time,
                    TIME_FORMAT(end_time, \'%H:%i\') AS end_time, note, remarks
                 FROM grafik_projekt_sluzby
                 WHERE user_id = :user_id
                 ORDER BY service_date, start_time, id'
            );
            $all->execute(['user_id' => $userId]);
            respond(200, ['entries' => $all->fetchAll()]);
        }

        $month = (string) ($_GET['month'] ?? '');
        if (!isValidMonth($month)) {
            respond(422, ['message' => 'Nieprawidłowy miesiąc.']);
        }

        $entries = $connection->prepare(
            'SELECT service_date, company, TIME_FORMAT(start_time, \'%H:%i\') AS start_time,
                TIME_FORMAT(end_time, \'%H:%i\') AS end_time, note, remarks
             FROM grafik_projekt_sluzby
             WHERE user_id = :user_id AND project_month = :month
             ORDER BY service_date, start_time, id'
        );
        $entries->execute(['user_id' => $userId, 'month' => $month]);

        $employments = $connection->prepare(
            'SELECT company, contract_type, employment_rate
             FROM user_employments
             WHERE user_id = :user_id
             ORDER BY company'
        );
        $employments->execute(['user_id' => $userId]);

        respond(200, [
            'month' => $month,
            'entries' => $entries->fetchAll(),
            'employments' => $employments->fetchAll(),
        ]);
    }

    if ($method === 'DELETE') {
        $month = (string) ($_GET['month'] ?? '');
        if (!isValidMonth($month)) {
            respond(422, ['message' => 'Nieprawidłowy miesiąc.']);
        }

        $connection->prepare(
            'DELETE FROM grafik_projekt_sluzby WHERE user_id = :user_id AND project_month = :month'
        )->execute(['user_id' => $userId, 'month' => $month]);
        respond(200, ['message' => 'Projekt został usunięty.']);
    }

    if ($method !== 'POST') {
        respond(405, ['message' => 'Niedozwolona metoda.']);
    }

    $body = json_decode((string) file_get_contents('php://input'), true);
    $month = is_array($body) ? (string) ($body['month'] ?? '') : '';
    $entries = is_array($body) && is_array($body['entries'] ?? null) ? $body['entries'] : null;
    if (!isValidMonth($month) || $entries === null || count($entries) > 500) {
        respond(422, ['message' => 'Nieprawidłowe dane projektu.']);
    }

    $rows = [];
    foreach ($entries as $entry) {
        $date = is_array($entry) ? (string) ($entry['date'] ?? '') : '';
        $company = is_array($entry) ? trim((string) ($entry['company'] ?? '')) : '';
        $startTime = is_array($entry) ? normalizeTime($entry['start_time'] ?? null) : null;
        $endTime = is_array($entry) ? normalizeTime($entry['end_time'] ?? null) : null;
        $note = is_array($entry) ? trim((string) ($entry['note'] ?? '')) : '';
        $remarks = is_array($entry) ? trim((string) ($entry['remarks'] ?? '')) : '';
        if (
            !str_starts_with($date, $month . '-')
            || DateTime::createFromFormat('!Y-m-d', $date) === false
            || DateTime::createFromFormat('!Y-m-d', $date)->format('Y-m-d') !== $date
            || $company === '' || mb_strlen($company) > 255
            || $startTime === null || $endTime === null || $startTime === $endTime
            || mb_strlen($note) > 255 || mb_strlen($remarks) > 500
        ) {
            respond(422, ['message' => 'Jedna ze służb w projekcie ma nieprawidłowe dane.']);
        }
        $rows[] = [$date, $company, $startTime, $endTime, $note, $remarks];
    }

    $connection->beginTransaction();
    $connection->prepare(
        'DELETE FROM grafik_projekt_sluzby WHERE user_id = :user_id AND project_month = :month'
    )->execute(['user_id' => $userId, 'month' => $month]);
    $insert = $connection->prepare(
        'INSERT INTO grafik_projekt_sluzby (user_id, project_month, service_date, company, start_time, end_time, note, remarks)
         VALUES (:user_id, :month, :service_date, :company, :start_time, :end_time, :note, :remarks)'
    );
    foreach ($rows as [$date, $company, $startTime, $endTime, $note, $remarks]) {
        $insert->execute([
            'user_id' => $userId,
            'month' => $month,
            'service_date' => $date,
            'company' => $company,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'note' => $note,
            'remarks' => $remarks,
        ]);
    }
    $connection->commit();

    respond(200, ['message' => 'Projekt został zapisany.', 'saved' => count($rows)]);
} catch (Throwable $exception) {
    if (isset($connection) && $connection->inTransaction()) {
        $connection->rollBack();
    }
    respond(500, ['message' => 'Nie udało się obsłużyć projektu grafiku.']);
}
