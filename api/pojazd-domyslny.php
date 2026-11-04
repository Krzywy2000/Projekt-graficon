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

try {
    $connection = databaseConnection();
    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy_uwagi (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            note TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            resolved_at DATETIME NULL,
            resolved_by BIGINT UNSIGNED NULL,
            PRIMARY KEY (id),
            KEY idx_vehicle_notes (vehicle_code, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
    $userQuery = $connection->prepare(
        'SELECT u.default_vehicle_code, u.imie, u.nazwisko,
                z.brand, z.model, z.carrier, z.seat_type, z.payload
         FROM users AS u
         LEFT JOIN ztm_pojazdy AS z ON z.vehicle_code = u.default_vehicle_code
         WHERE u.id = :user_id LIMIT 1'
    );
    $userQuery->execute(['user_id' => $_SESSION['user_id']]);
    $vehicle = $userQuery->fetch();

    if ($vehicle === false || empty($vehicle['default_vehicle_code'])) {
        echo json_encode(['vehicle' => null], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    $vehicleCode = (string) $vehicle['default_vehicle_code'];
    $notesQuery = $connection->prepare(
        'SELECT n.note,
                DATE_FORMAT(n.created_at, \'%d.%m.%Y %H:%i\') AS created_at,
                TRIM(CONCAT(COALESCE(u.imie, \'\'), \' \', COALESCE(u.nazwisko, \'\'))) AS author
         FROM ztm_pojazdy_uwagi AS n
         LEFT JOIN users AS u ON u.id = n.user_id
         WHERE n.vehicle_code = :vehicle_code AND n.resolved_at IS NULL
         ORDER BY n.created_at DESC, n.id DESC'
    );
    $notesQuery->execute(['vehicle_code' => $vehicleCode]);

    $today = (new DateTimeImmutable('today', new DateTimeZone('Europe/Warsaw')))->format('Y-m-d');
    $servicesQuery = $connection->prepare(
        'SELECT service_date AS Data,
                service AS nazwa_sluzby,
                from_time AS godzina_rozpoczecia,
                \'-\' AS miejsce_rozpoczecia,
                to_time AS godzina_zakoczenia,
                \'-\' AS miejsce_zakonczenia,
                :carrier AS firma,
                \'\' AS uwagi_grafikowe
         FROM cristalbus_sluzby
         WHERE service_date = :today AND vehicle_code = :vehicle_code
         ORDER BY from_time ASC'
    );
    $servicesQuery->execute([
        'carrier' => (string) ($vehicle['carrier'] ?? '-'),
        'today' => $today,
        'vehicle_code' => $vehicleCode,
    ]);

    echo json_encode([
        'vehicle' => [
            'code' => $vehicleCode,
            'brand' => $vehicle['brand'] ?? '',
            'model' => $vehicle['model'] ?? '',
            'carrier' => $vehicle['carrier'] ?? '',
            'seat_type' => $vehicle['seat_type'] ?? '',
            'details' => json_decode((string) ($vehicle['payload'] ?? '{}'), true, 512, JSON_THROW_ON_ERROR),
            'default_user' => trim((string) ($vehicle['imie'] ?? '') . ' ' . (string) ($vehicle['nazwisko'] ?? '')),
        ],
        'notes' => $notesQuery->fetchAll(),
        'services' => $servicesQuery->fetchAll(),
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać danych pojazdu domyślnego.'], JSON_UNESCAPED_UNICODE);
}
