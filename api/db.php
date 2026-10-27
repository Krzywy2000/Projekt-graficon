<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');

try {
    databaseConnection();

    echo json_encode(['connected' => true], JSON_THROW_ON_ERROR);
} catch (PDOException $exception) {
    http_response_code(500);
    echo json_encode([
        'connected' => false,
        'message' => 'Nie udało się połączyć z bazą danych.',
    ], JSON_THROW_ON_ERROR);
}
