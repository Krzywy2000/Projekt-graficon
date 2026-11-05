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

$company = trim((string) ($_POST['company'] ?? ''));
if ($company === '' || preg_match('/^.{1,255}$/us', $company) !== 1) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowa nazwa firmy.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$rawIds = $_POST['ids'] ?? [];
$rawIds = is_array($rawIds) ? $rawIds : [$rawIds];
$ids = [];
foreach ($rawIds as $value) {
    $id = filter_var($value, FILTER_VALIDATE_INT);
    if ($id === false || $id < 1) {
        http_response_code(400);
        echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $ids[] = $id;
}
$ids = array_values(array_unique($ids));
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
        "SELECT id FROM grafik_biezacy WHERE id IN ({$placeholders}) AND id_pracownika = ?"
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
        "UPDATE grafik_biezacy SET firma = ? WHERE id IN ({$placeholders}) AND id_pracownika = ?"
    );
    $statement->execute([$company, ...$ids, $_SESSION['user_id']]);
    $connection->commit();

    echo json_encode(['updated' => count($ids)], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    if (isset($connection) && $connection->inTransaction()) {
        $connection->rollBack();
    }
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się zmienić firmy służb.'], JSON_UNESCAPED_UNICODE);
}
