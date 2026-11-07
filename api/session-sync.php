<?php

declare(strict_types=1);

// Synchronizacja bazy pojazdów ZTM i historii służb (z Cristalbus)
// uruchamiana przy rozpoczęciu sesji użytkownika (logowanie lub pierwsze wejście po wygaśnięciu sesji).

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/ztm-sync.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

// Zapobiegamy wielokrotnemu uruchamianiu sync w ramach jednej sesji.
$lastSync = $_SESSION['ztm_last_sync'] ?? null;
$syncInterval = 1800; // 30 minut

if ($lastSync !== null && (time() - (int) $lastSync) < $syncInterval) {
    echo json_encode([
        'skipped' => true,
        'reason' => 'sync_recent',
        'last_sync' => $lastSync,
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
}

// Nie utrzymujemy sesji podczas długich zapytań HTTP.
session_write_close();

$result = [
    'ztm' => ['status' => 'error', 'message' => ''],
    'cristalbus' => ['status' => 'error', 'message' => ''],
];

try {
    $connection = databaseConnection();

    try {
        $ztmResult = syncZtmVehicles($connection);
        $result['ztm'] = [
            'status' => 'success',
            'synced' => $ztmResult['synced'],
        ];
    } catch (Throwable $ztmException) {
        $result['ztm'] = [
            'status' => 'error',
            'message' => $ztmException->getMessage(),
        ];
    }

    try {
        $cristalbusResult = syncCristalbusServices($connection);
        $result['cristalbus'] = [
            'status' => 'success',
            'checked_dates' => $cristalbusResult['checked_dates'],
            'saved_services' => $cristalbusResult['saved_services'],
        ];
    } catch (Throwable $cristalbusException) {
        $result['cristalbus'] = [
            'status' => 'error',
            'message' => $cristalbusException->getMessage(),
        ];
    }

    // Zapisujemy timestamp sync w sesji — wymaga to ponownego otwarcia sesji.
    session_start();
    $_SESSION['ztm_last_sync'] = time();
    session_write_close();

    echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się zsynchronizować bazy pojazdów.'], JSON_UNESCAPED_UNICODE);
}
