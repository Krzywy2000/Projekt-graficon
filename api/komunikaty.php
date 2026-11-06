<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/gait-sync.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $connection = databaseConnection();
    ensureGaitAnnouncementsTable($connection);

    $settingsStatement = $connection->prepare(
        'SELECT gait_auto_sync, gait_login, gait_password FROM users WHERE id = :id LIMIT 1'
    );
    $settingsStatement->execute(['id' => $_SESSION['user_id']]);
    $settings = $settingsStatement->fetch();
    $gaitSyncEnabled = $settings !== false
        && $settings['gait_auto_sync'] === 'yes'
        && !empty($settings['gait_login'])
        && !empty($settings['gait_password']);

    if (!$gaitSyncEnabled) {
        echo json_encode(['enabled' => false, 'announcements' => []], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    $statement = $connection->prepare(
        'SELECT MAX(id) AS id, data_polecenia AS date, nazwa_polecenia AS name, numer_polecenia AS number, plik_url AS file_url
         FROM gait_komunikaty
         GROUP BY data_polecenia, nazwa_polecenia, numer_polecenia, plik_url
         ORDER BY data_polecenia DESC, id DESC'
    );
        $statement->execute();

    echo json_encode(
        ['enabled' => true, 'announcements' => $statement->fetchAll()],
        JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE
    );
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać komunikatów.'], JSON_UNESCAPED_UNICODE);
}
