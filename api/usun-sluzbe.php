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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$ids = $_POST['ids'] ?? ($_POST['id'] ?? []);
$ids = is_array($ids) ? $ids : [$ids];
$ids = array_values(array_unique(array_filter(array_map(
    static fn ($value) => filter_var($value, FILTER_VALIDATE_INT),
    $ids
))));
if ($ids === []) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $connection = databaseConnection();

    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $statement = $connection->prepare(
        "DELETE FROM grafik_biezacy WHERE id IN ({$placeholders}) AND id_pracownika = ?"
    );
    $statement->execute([...$ids, $_SESSION['user_id']]);

    if ($statement->rowCount() !== count($ids)) {
        http_response_code(404);
        echo json_encode(['message' => 'Nie znaleziono służby.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    echo json_encode(['deleted' => $statement->rowCount()], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się usunąć służby.'], JSON_UNESCAPED_UNICODE);
}
