<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_start();

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

function ensureVehiclePhotosTable(PDO $connection): void
{
    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy_zdjecia (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            uploaded_by BIGINT UNSIGNED NOT NULL,
            mime_type VARCHAR(50) NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            image_data LONGBLOB NOT NULL,
            uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_vehicle_photo (vehicle_code),
            KEY idx_vehicle_photo_uploader (uploaded_by)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

function vehicleCodeFromRequest(): string
{
    $vehicleCode = trim((string) ($_GET['vehicle'] ?? $_POST['vehicle'] ?? ''));
    if ($vehicleCode === '' || strlen($vehicleCode) > 50) {
        throw new InvalidArgumentException('Nieprawidłowy numer pojazdu.');
    }
    return $vehicleCode;
}

try {
    $connection = databaseConnection();
    ensureVehiclePhotosTable($connection);
    $vehicleCode = vehicleCodeFromRequest();

    $vehicleCheck = $connection->prepare(
        'SELECT COUNT(*) FROM ztm_pojazdy
         WHERE vehicle_code = :vehicle_code AND transportation_type = \'Autobus\''
    );
    $vehicleCheck->execute(['vehicle_code' => $vehicleCode]);
    if ((int) $vehicleCheck->fetchColumn() === 0) {
        throw new InvalidArgumentException('Pojazd nie istnieje w lokalnej bazie autobusów.');
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $photoQuery = $connection->prepare(
            'SELECT mime_type, image_data FROM ztm_pojazdy_zdjecia WHERE vehicle_code = :vehicle_code LIMIT 1'
        );
        $photoQuery->execute(['vehicle_code' => $vehicleCode]);
        $photo = $photoQuery->fetch();
        if ($photo === false) {
            http_response_code(404);
            exit;
        }

        header('Content-Type: ' . $photo['mime_type']);
        header('Cache-Control: private, max-age=300');
        echo $photo['image_data'];
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $file = $_FILES['photo'] ?? null;
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new InvalidArgumentException('Wybierz prawidłowy plik zdjęcia.');
    }
    if ((int) $file['size'] > 5 * 1024 * 1024) {
        throw new InvalidArgumentException('Zdjęcie może mieć maksymalnie 5 MB.');
    }

    $imageData = file_get_contents((string) $file['tmp_name']);
    if (!is_string($imageData) || $imageData === '') {
        throw new InvalidArgumentException('Nie udało się odczytać zdjęcia.');
    }

    $imageInfo = @getimagesizefromstring($imageData);
    $mimeType = is_array($imageInfo) ? (string) ($imageInfo['mime'] ?? '') : '';
    $allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!in_array($mimeType, $allowedMimeTypes, true)) {
        throw new InvalidArgumentException('Dozwolone są zdjęcia JPG, PNG, GIF lub WebP.');
    }

    $savePhoto = $connection->prepare(
        'INSERT INTO ztm_pojazdy_zdjecia (vehicle_code, uploaded_by, mime_type, file_name, image_data)
         VALUES (:vehicle_code, :uploaded_by, :mime_type, :file_name, :image_data)
         ON DUPLICATE KEY UPDATE
             uploaded_by = VALUES(uploaded_by),
             mime_type = VALUES(mime_type),
             file_name = VALUES(file_name),
             image_data = VALUES(image_data),
             uploaded_at = CURRENT_TIMESTAMP'
    );
    $savePhoto->bindValue(':vehicle_code', $vehicleCode);
    $savePhoto->bindValue(':uploaded_by', (int) $_SESSION['user_id'], PDO::PARAM_INT);
    $savePhoto->bindValue(':mime_type', $mimeType);
    $savePhoto->bindValue(':file_name', basename((string) $file['name']));
    $savePhoto->bindValue(':image_data', $imageData, PDO::PARAM_LOB);
    $savePhoto->execute();

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['saved' => true], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code($exception instanceof InvalidArgumentException ? 400 : 500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => $exception->getMessage()], JSON_UNESCAPED_UNICODE);
}
