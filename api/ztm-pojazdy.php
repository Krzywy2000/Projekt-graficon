<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/ztm-sync.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}



try {
    $connection = databaseConnection();
    ensureZtmVehiclesTable($connection);

    // POST wymusza ręczną synchronizację z ZTM (np. gdy baza jest pusta).
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        session_write_close();
        $syncResult = syncZtmVehicles($connection);
        echo json_encode([
            'synced' => true,
            'count' => $syncResult['synced'],
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    // GET zwraca dane z lokalnej bazy (bez pobierania z ZTM).
    $vehicles = $connection->query(
        'SELECT z.vehicle_code, z.carrier, z.vehicle_characteristics, z.brand, z.model, z.production_year, z.seat_type,
            z.source_url, z.synced_at, z.payload,
            GROUP_CONCAT(
                DISTINCT TRIM(CONCAT(COALESCE(u.imie, \'\'), \' \', COALESCE(u.nazwisko, \'\')))
                ORDER BY u.nazwisko, u.imie SEPARATOR \', \'
            ) AS default_user
         FROM ztm_pojazdy AS z
         LEFT JOIN users AS u ON u.default_vehicle_code = z.vehicle_code
         WHERE z.transportation_type = \'Autobus\'
         GROUP BY z.id, z.vehicle_code, z.carrier, z.vehicle_characteristics, z.brand, z.model,
                  z.production_year, z.seat_type, z.source_url, z.synced_at, z.payload
         ORDER BY z.vehicle_code'
    )->fetchAll();

    $vehicles = array_map(static function (array $vehicle): array {
        $vehicle['details'] = json_decode((string) $vehicle['payload'], true, 512, JSON_THROW_ON_ERROR);
        unset($vehicle['payload']);
        return $vehicle;
    }, $vehicles);

    echo json_encode([
        'vehicles' => $vehicles,
        'source_count' => count($vehicles),
        'synced_at' => date('c'),
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode([
        'message' => 'Nie udało się pobrać bazy autobusów ZTM.',
    ], JSON_UNESCAPED_UNICODE);
}