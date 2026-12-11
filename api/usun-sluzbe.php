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

$ids = $_POST['ids'] ?? ($_POST['id'] ?? []);
$ids = is_array($ids) ? $ids : [$ids];
$validIds = [];
foreach ($ids as $value) {
    $id = filter_var($value, FILTER_VALIDATE_INT);
    if ($id === false || $id < 1) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $validIds[] = $id;
}
$ids = array_values(array_unique($validIds));
if ($ids === [] || count($ids) > 500) {
    http_response_code(400);
    echo json_encode(['message' => 'Wybierz od 1 do 500 służb.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $connection = databaseConnection();
    $connection->beginTransaction();

    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $ownedServices = $connection->prepare(
        "SELECT id FROM grafik_biezacy WHERE id IN ({$placeholders}) AND id_pracownika = ? FOR UPDATE"
    );
    $ownedServices->execute([...$ids, $_SESSION['user_id']]);
    $ownedIds = $ownedServices->fetchAll(PDO::FETCH_COLUMN);
    if (count($ownedIds) !== count($ids)) {
        $connection->rollBack();
        http_response_code(404);
        echo json_encode(['message' => 'Nie znaleziono wszystkich wybranych służb.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $statement = $connection->prepare(
        "DELETE FROM grafik_biezacy WHERE id IN ({$placeholders}) AND id_pracownika = ?"
    );
    $statement->execute([...$ids, $_SESSION['user_id']]);
    $connection->commit();

    echo json_encode(['deleted' => $statement->rowCount()], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    if (isset($connection) && $connection->inTransaction()) {
        $connection->rollBack();
    }
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się usunąć służby.'], JSON_UNESCAPED_UNICODE);
}
