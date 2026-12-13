<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/csrf.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
    exit;
}

requireCsrfToken();

$serviceId = filter_var($_POST['service_id'] ?? null, FILTER_VALIDATE_INT);
$fleetNumber = trim((string) ($_POST['fleet_number'] ?? ''));

if ($serviceId === false || $serviceId < 1) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($fleetNumber === '' || strlen($fleetNumber) > 50) {
    http_response_code(422);
    echo json_encode(['message' => 'Podaj numer pojazdu (maksymalnie 50 znaków).'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $connection = databaseConnection();
    $statement = $connection->prepare(
        'UPDATE grafik_biezacy
         SET numer_taborowy = :fleet_number
         WHERE id = :id
           AND id_pracownika = :user_id
           AND (numer_taborowy IS NULL OR TRIM(numer_taborowy) = \'\')'
    );
    $statement->execute([
        'fleet_number' => $fleetNumber,
        'id' => $serviceId,
        'user_id' => $_SESSION['user_id'],
    ]);

    if ($statement->rowCount() !== 1) {
        http_response_code(409);
        echo json_encode([
            'message' => 'Numer pojazdu tej służby został już dodany lub służba nie istnieje.',
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    echo json_encode([
        'success' => true,
        'fleet_number' => $fleetNumber,
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się zapisać numeru pojazdu.'], JSON_UNESCAPED_UNICODE);
}
