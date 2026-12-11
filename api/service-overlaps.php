<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/gait-sync.php';

session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET');
    echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$dateValue = $_GET['date'] ?? null;
$startTimeValue = $_GET['start_time'] ?? null;
$endTimeValue = $_GET['end_time'] ?? null;
$date = is_string($dateValue) ? trim($dateValue) : '';
$startTime = is_string($startTimeValue) ? trim($startTimeValue) : '';
$endTime = is_string($endTimeValue) ? trim($endTimeValue) : '';
$validDate = DateTime::createFromFormat('!Y-m-d', $date);
$validStartTime = DateTime::createFromFormat('!H:i', $startTime);
$validEndTime = DateTime::createFromFormat('!H:i', $endTime);

if (
    !$validDate || $validDate->format('Y-m-d') !== $date
    || !$validStartTime || $validStartTime->format('H:i') !== $startTime
    || !$validEndTime || $validEndTime->format('H:i') !== $endTime
) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowa data lub godziny służby.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$vehicleCount = null;
if (isset($_GET['vehicle_count'])) {
    if (!is_string($_GET['vehicle_count'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowa liczba pojazdów.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($_GET['vehicle_count'] !== '') {
        $vehicleCount = filter_var(
            $_GET['vehicle_count'],
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 9999]]
        );
    }
    if ($vehicleCount === false) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowa liczba pojazdów.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

$excludeId = null;
if (isset($_GET['exclude_id'])) {
    if (!is_string($_GET['exclude_id'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}
if (isset($_GET['exclude_id']) && $_GET['exclude_id'] !== '') {
    $excludeId = filter_var($_GET['exclude_id'], FILTER_VALIDATE_INT);
    if ($excludeId === false || $excludeId < 1) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

try {
    $connection = databaseConnection();
    $query = 'SELECT id, Data AS date, nazwa_sluzby AS service_name,
                     godzina_rozpoczecia AS start_time, godzina_zakoczenia AS end_time,
                     liczba_pojazdow AS vehicle_count
              FROM grafik_biezacy
              WHERE id_pracownika = :user_id';
    $parameters = ['user_id' => $_SESSION['user_id']];
    if ($excludeId !== null) {
        $query .= ' AND id <> :exclude_id';
        $parameters['exclude_id'] = $excludeId;
    }

    $statement = $connection->prepare($query);
    $statement->execute($parameters);
    $candidate = [
        'date' => $date,
        'start_time' => $startTime,
        'end_time' => $endTime,
        'vehicle_count' => $vehicleCount,
    ];
    $conflicts = [];

    while ($existing = $statement->fetch()) {
        if (!gaitServicesOverlap($candidate, $existing)) {
            continue;
        }

        $conflicts[] = [
            'id' => (int) $existing['id'],
            'date' => $existing['date'],
            'service_name' => $existing['service_name'],
            'start_time' => substr((string) $existing['start_time'], 0, 5),
            'end_time' => substr((string) $existing['end_time'], 0, 5),
        ];
    }

    echo json_encode(['conflicts' => $conflicts], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się sprawdzić kolizji służb.'], JSON_UNESCAPED_UNICODE);
}
