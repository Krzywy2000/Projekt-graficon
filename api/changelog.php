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

const CURRENT_APP_VERSION = '1.01';

// Historia zmian pokazywana w oknie pop-up po zalogowaniu (najnowsza wersja pierwsza).
const CHANGELOG_HISTORY = [
    [
        'version' => '1.01',
        'date' => '2026-08-29',
        'items' => [
            'Rejestracja wymaga teraz podania adresu e-mail oraz umożliwia reset zapomnianego hasła.',
            'Automatyczna synchronizacja grafiku z podziałami GAiT po zalogowaniu (z możliwością wyłączenia w Ustawieniach).',
            'Poprawiono odczyt tabeli podziałów GAiT, aby prawidłowo rozpoznawać wszystkie służby.',
            'Nowy monit na stronie głównej o zaimportowaniu danych, gdy grafik jest pusty.',
            'Dodane zostały komunikaty pobierane z podziałów GAiT (wymagana jest zgoda na automatyczną synchronizację).',
            'Poprawiono błędy z wyświetlaniem aktualnych służb w grafiku.',
            'Poprawione zostały mniejsze błędy zgłaszane podczas testów.',
        ],
    ],
];

try {
    $connection = databaseConnection();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $statement = $connection->prepare('SELECT changelog_version_seen FROM users WHERE id = :id LIMIT 1');
        $statement->execute(['id' => $_SESSION['user_id']]);
        $seenVersion = $statement->fetchColumn();

        echo json_encode([
            'version' => CURRENT_APP_VERSION,
            'seen' => $seenVersion === CURRENT_APP_VERSION,
            'history' => CHANGELOG_HISTORY,
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $statement = $connection->prepare('UPDATE users SET changelog_version_seen = :version WHERE id = :id');
    $statement->execute(['version' => CURRENT_APP_VERSION, 'id' => $_SESSION['user_id']]);

    echo json_encode(['ok' => true], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się obsłużyć changelogu.'], JSON_UNESCAPED_UNICODE);
}
