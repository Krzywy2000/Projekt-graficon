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

const GDANSK_HISTORY_LIMIT = 50;

function ensureVehicleNotesTable(PDO $connection): void
{
    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy_uwagi (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            note TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_vehicle_notes (vehicle_code, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $columns = $connection->query('SHOW COLUMNS FROM ztm_pojazdy_uwagi')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('resolved_at', $columns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy_uwagi ADD COLUMN resolved_at DATETIME NULL AFTER created_at');
    }
    if (!in_array('resolved_by', $columns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy_uwagi ADD COLUMN resolved_by BIGINT UNSIGNED NULL AFTER resolved_at');
    }
}

function fetchVehicleNotes(PDO $connection, string $vehicleCode): array
{
    $notesQuery = $connection->prepare(
        'SELECT n.id, n.note,
                DATE_FORMAT(n.created_at, \'%d.%m.%Y %H:%i\') AS created_at,
            TRIM(CONCAT(COALESCE(u.imie, \'\'), \' \', COALESCE(u.nazwisko, \'\'))) AS author,
            n.resolved_at,
            DATE_FORMAT(n.resolved_at, \'%d.%m.%Y %H:%i\') AS resolved_at_formatted,
            TRIM(CONCAT(COALESCE(resolver.imie, \'\'), \' \', COALESCE(resolver.nazwisko, \'\'))) AS resolved_by_author
         FROM ztm_pojazdy_uwagi AS n
         LEFT JOIN users AS u ON u.id = n.user_id
         LEFT JOIN users AS resolver ON resolver.id = n.resolved_by
         WHERE n.vehicle_code = :vehicle_code
         ORDER BY n.created_at DESC, n.id DESC'
    );
    $notesQuery->execute(['vehicle_code' => $vehicleCode]);
    return $notesQuery->fetchAll();
}

try {
    $connection = databaseConnection();
    ensureGdanskServicesHistoryTable($connection);
    ensureVehicleNotesTable($connection);
    $vehicleRows = $connection->query(
        'SELECT vehicle_code FROM ztm_pojazdy WHERE transportation_type IN (\'Autobus\', \'Tramwaj\')'
    )->fetchAll(PDO::FETCH_COLUMN);
    $vehicleCodes = array_fill_keys(array_map('strval', $vehicleRows), true);

    if (($_GET['action'] ?? '') === 'sync') {
        session_write_close();
        echo json_encode(syncGdanskGeneratedServices($connection), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    $vehicleCode = trim((string) ($_GET['vehicle'] ?? ''));
    if ($vehicleCode === '' || strlen($vehicleCode) > 50) {
        throw new InvalidArgumentException('Nieprawidłowy numer pojazdu.');
    }

    if (!isset($vehicleCodes[$vehicleCode])) {
        throw new InvalidArgumentException('Pojazd nie istnieje w lokalnej bazie.');
    }

    if (($_GET['action'] ?? '') === 'notes') {
        echo json_encode([
            'vehicle' => $vehicleCode,
            'notes' => fetchVehicleNotes($connection, $vehicleCode),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (($_GET['action'] ?? '') === 'add_note') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            throw new InvalidArgumentException('Nieprawidłowa metoda zapisu uwagi.');
        }

        $note = trim((string) ($_POST['note'] ?? ''));
        if ($note === '' || strlen($note) > 2000) {
            throw new InvalidArgumentException('Uwaga musi zawierać od 1 do 2000 znaków.');
        }

        $saveNote = $connection->prepare(
            'INSERT INTO ztm_pojazdy_uwagi (vehicle_code, user_id, note)
             VALUES (:vehicle_code, :user_id, :note)'
        );
        $saveNote->execute([
            'vehicle_code' => $vehicleCode,
            'user_id' => (int) $_SESSION['user_id'],
            'note' => $note,
        ]);

        echo json_encode([
            'vehicle' => $vehicleCode,
            'notes' => fetchVehicleNotes($connection, $vehicleCode),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (($_GET['action'] ?? '') === 'resolve_note') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            throw new InvalidArgumentException('Nieprawidłowa metoda oznaczania uwagi.');
        }

        $noteId = filter_var($_POST['note_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($noteId === false || $noteId === null) {
            throw new InvalidArgumentException('Nieprawidłowa uwaga.');
        }

        $resolveNote = $connection->prepare(
            'UPDATE ztm_pojazdy_uwagi
             SET resolved_at = NOW(), resolved_by = :resolved_by
             WHERE id = :id AND vehicle_code = :vehicle_code AND resolved_at IS NULL'
        );
        $resolveNote->execute([
            'resolved_by' => (int) $_SESSION['user_id'],
            'id' => $noteId,
            'vehicle_code' => $vehicleCode,
        ]);

        echo json_encode([
            'vehicle' => $vehicleCode,
            'notes' => fetchVehicleNotes($connection, $vehicleCode),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    $historyQuery = $connection->prepare(
        'SELECT service_date AS date, service, from_time AS `from`, to_time AS `to`, source
         FROM gdansk_sluzby
         WHERE vehicle_code = :vehicle_code
         ORDER BY CASE WHEN source = \'cristalbus\' THEN 0 ELSE 1 END,
                  service_date DESC, from_time DESC
         LIMIT ' . GDANSK_HISTORY_LIMIT
    );
    $historyQuery->execute(['vehicle_code' => $vehicleCode]);

    echo json_encode([
        'vehicle' => $vehicleCode,
        'history' => $historyQuery->fetchAll(),
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(400);
    echo json_encode([
        'message' => 'Nie udało się pobrać ostatnich służb pojazdu.',
    ], JSON_UNESCAPED_UNICODE);
}