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

session_write_close();

const VEHICLE_LATEST_NOTES_LIMIT = 10;

try {
    $connection = databaseConnection();
    $notesQuery = $connection->query(
        'SELECT n.vehicle_code, n.note,
                DATE_FORMAT(n.created_at, \'%d.%m.%Y %H:%i\') AS created_at,
                TRIM(CONCAT(COALESCE(u.imie, \'\'), \' \', COALESCE(u.nazwisko, \'\'))) AS author
         FROM ztm_pojazdy_uwagi AS n
         LEFT JOIN users AS u ON u.id = n.user_id
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT ' . VEHICLE_LATEST_NOTES_LIMIT
    );

    echo json_encode([
        'notes' => $notesQuery->fetchAll(),
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    error_log('Nie udało się pobrać najnowszych wpisów o pojazdach. Kod: ' . $exception->getCode());
    http_response_code(500);
    echo json_encode([
        'message' => 'Nie udało się pobrać najnowszych wpisów o pojazdach.',
    ], JSON_UNESCAPED_UNICODE);
}
