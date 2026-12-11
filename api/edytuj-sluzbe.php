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

$id = filter_var($_GET['id'] ?? $_POST['id'] ?? null, FILTER_VALIDATE_INT);
if (!$id) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowe ID służby.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$fromHistory = ($_POST['return_to'] ?? '') === 'history';
$editUrl = "pages/edytuj-sluzbe.html?id={$id}" . ($fromHistory ? '&from=history' : '');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrfToken();
}

try {
    $connection = databaseConnection();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $statement = $connection->prepare(
            'SELECT Data, nazwa_sluzby, godzina_rozpoczecia, miejsce_rozpoczecia,
                    godzina_zakoczenia, poprzednia_godzina_rozpoczecia, poprzednia_godzina_zakoczenia,
                    miejsce_zakonczenia, firma, numer_taborowy, liczba_pojazdow, uwagi, uwagi_grafikowe,
                    gait_ostatnia_aktualizacja, gait_nieaktualna
             FROM grafik_biezacy
             WHERE id = :id AND id_pracownika = :user_id
             LIMIT 1'
        );
        $statement->execute(['id' => $id, 'user_id' => $_SESSION['user_id']]);
        $service = $statement->fetch();

        if ($service === false) {
            http_response_code(404);
            echo json_encode(['message' => 'Nie znaleziono służby.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        echo json_encode($service, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $date = trim((string) ($_POST['date'] ?? ''));
    $serviceName = trim((string) ($_POST['service_name'] ?? ''));
    $startTime = trim((string) ($_POST['start_time'] ?? ''));
    $startPlace = trim((string) ($_POST['start_place'] ?? ''));
    $endTime = trim((string) ($_POST['end_time'] ?? ''));
    $endPlace = trim((string) ($_POST['end_place'] ?? ''));
    $company = trim((string) ($_POST['company'] ?? ''));
    $fleetNumber = trim((string) ($_POST['fleet_number'] ?? ''));
    $notes = trim((string) ($_POST['notes'] ?? ''));
    $validDate = DateTime::createFromFormat('Y-m-d', $date);
    $validStartTime = DateTime::createFromFormat('H:i', $startTime);
    $validEndTime = DateTime::createFromFormat('H:i', $endTime);

    if (
        $date === '' || $serviceName === '' || $startPlace === '' || $endPlace === '' || $company === ''
        || !$validDate || $validDate->format('Y-m-d') !== $date
        || !$validStartTime || $validStartTime->format('H:i') !== $startTime
        || !$validEndTime || $validEndTime->format('H:i') !== $endTime
    ) {
        header('Location: ' . applicationPath($editUrl . '&result=error'), true, 303);
        exit;
    }

    $serviceStart = new DateTime("{$date} {$startTime}");
    $currentStatement = $connection->prepare(
        'SELECT godzina_rozpoczecia, godzina_zakoczenia, liczba_pojazdow,
                poprzednia_godzina_rozpoczecia, poprzednia_godzina_zakoczenia
         FROM grafik_biezacy WHERE id = :id AND id_pracownika = :user_id LIMIT 1'
    );
    $currentStatement->execute(['id' => $id, 'user_id' => $_SESSION['user_id']]);
    $currentService = $currentStatement->fetch();
    if ($currentService === false) {
        header('Location: ' . applicationPath($editUrl . '&result=error'), true, 303);
        exit;
    }
    $vehicleCount = null;
    if ($currentService['liczba_pojazdow'] !== null) {
        $vehicleCount = filter_var(
            $_POST['vehicle_count'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 9999]]
        );
        if ($vehicleCount === false) {
            header('Location: ' . applicationPath($editUrl . '&result=error'), true, 303);
            exit;
        }
        $serviceName = 'Wodory';
        $endTime = $startTime;
        $startPlace = '-';
        $endPlace = '-';
        $company = 'Wróbel';
    }

    $serviceEnd = new DateTime("{$date} {$endTime}");
    if ($vehicleCount !== null) {
        $serviceEnd->modify('+1 minute');
    } elseif ($serviceEnd <= $serviceStart) {
        $serviceEnd->modify('+1 day');
    }

    $previousStart = $currentService['godzina_rozpoczecia'] !== "{$startTime}:00"
        ? $currentService['godzina_rozpoczecia']
        : $currentService['poprzednia_godzina_rozpoczecia'];
    $previousEnd = $currentService['godzina_zakoczenia'] !== "{$endTime}:00"
        ? $currentService['godzina_zakoczenia']
        : $currentService['poprzednia_godzina_zakoczenia'];

    $existingStatement = $connection->prepare(
        'SELECT Data, godzina_rozpoczecia, godzina_zakoczenia, liczba_pojazdow
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND id <> :id'
    );
    $existingStatement->execute(['user_id' => $_SESSION['user_id'], 'id' => $id]);

    while ($existing = $existingStatement->fetch()) {
        $existingStart = new DateTime("{$existing['Data']} {$existing['godzina_rozpoczecia']}");
        $existingEnd = new DateTime("{$existing['Data']} {$existing['godzina_zakoczenia']}");
        if ($existing['liczba_pojazdow'] !== null) {
            $existingEnd->modify('+1 minute');
        } elseif ($existingEnd <= $existingStart) {
            $existingEnd->modify('+1 day');
        }

        if ($serviceStart < $existingEnd && $existingStart < $serviceEnd) {
            header('Location: ' . applicationPath($editUrl . '&result=overlap'), true, 303);
            exit;
        }
    }

    $statement = $connection->prepare(
        'UPDATE grafik_biezacy
         SET Data = :date, nazwa_sluzby = :service_name, godzina_rozpoczecia = :start_time,
             miejsce_rozpoczecia = :start_place, godzina_zakoczenia = :end_time,
             miejsce_zakonczenia = :end_place, firma = :company, numer_taborowy = :fleet_number,
             liczba_pojazdow = :vehicle_count, uwagi = :notes, poprzednia_godzina_rozpoczecia = :previous_start,
             poprzednia_godzina_zakoczenia = :previous_end
         WHERE id = :id AND id_pracownika = :user_id'
    );
    $statement->execute([
        'date' => $date,
        'service_name' => $serviceName,
        'start_time' => $startTime,
        'start_place' => $startPlace,
        'end_time' => $endTime,
        'end_place' => $endPlace,
        'company' => $company,
        'fleet_number' => $fleetNumber,
        'vehicle_count' => $vehicleCount,
        'notes' => $notes,
        'previous_start' => $previousStart,
        'previous_end' => $previousEnd,
        'id' => $id,
        'user_id' => $_SESSION['user_id'],
    ]);

    $returnUrl = $fromHistory
        ? 'pages/historia-sluzb.html?result=updated&month=' . substr($date, 0, 7) . "&edited_id={$id}"
        : "pages/grafik.html?result=updated&edited_id={$id}";
    header('Location: ' . applicationPath($returnUrl), true, 303);
    exit;
} catch (Throwable $exception) {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        header('Location: ' . applicationPath($editUrl . '&result=error'), true, 303);
        exit;
    }

    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się obsłużyć służby.'], JSON_UNESCAPED_UNICODE);
}
