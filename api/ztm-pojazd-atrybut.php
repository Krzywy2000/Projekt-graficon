<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

const VALID_SEAT_TYPES = ['', 'old', 'new'];

try {
    $connection = databaseConnection();
    $columns = $connection->query('SHOW COLUMNS FROM ztm_pojazdy')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('seat_type', $columns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy ADD COLUMN seat_type VARCHAR(10) NULL AFTER production_year');
    }
    $vehicleCode = trim((string) ($_GET['vehicle'] ?? $_POST['vehicle'] ?? ''));
    if ($vehicleCode === '' || strlen($vehicleCode) > 50) {
        throw new InvalidArgumentException('Nieprawidłowy numer pojazdu.');
    }

    $vehicleCheck = $connection->prepare(
        'SELECT COUNT(*) FROM ztm_pojazdy
         WHERE vehicle_code = :vehicle_code AND transportation_type = \'Autobus\''
    );
    $vehicleCheck->execute(['vehicle_code' => $vehicleCode]);
    if ((int) $vehicleCheck->fetchColumn() === 0) {
        throw new InvalidArgumentException('Pojazd nie istnieje w lokalnej bazie autobusów.');
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $query = $connection->prepare('SELECT seat_type FROM ztm_pojazdy WHERE vehicle_code = :vehicle_code LIMIT 1');
        $query->execute(['vehicle_code' => $vehicleCode]);
        echo json_encode(['seat_type' => $query->fetchColumn() ?: ''], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $seatType = (string) ($_POST['seat_type'] ?? '');
    if (!in_array($seatType, VALID_SEAT_TYPES, true)) {
        throw new InvalidArgumentException('Nieprawidłowy typ fotela.');
    }

    $update = $connection->prepare(
        'UPDATE ztm_pojazdy SET seat_type = :seat_type WHERE vehicle_code = :vehicle_code'
    );
    $update->execute([
        'seat_type' => $seatType !== '' ? $seatType : null,
        'vehicle_code' => $vehicleCode,
    ]);

    echo json_encode(['saved' => true, 'seat_type' => $seatType], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code($exception instanceof InvalidArgumentException ? 400 : 500);
    echo json_encode(['message' => $exception->getMessage()], JSON_UNESCAPED_UNICODE);
}
