<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/gait-sync.php';

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

if (!isset($_SESSION['user_id'])) {
    header('Location: ' . applicationPath('pages/logowanie.html'), true, 303);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['credentials'])) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'login' => $_SESSION['gait_login'] ?? '',
        'password' => $_SESSION['gait_password'] ?? '',
    ], JSON_THROW_ON_ERROR);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . applicationPath('pages/dodaj-sluzbe.html'), true, 303);
    exit;
}

$isPdfImport = false;

try {
    $connection = databaseConnection();

    $statement = $connection->prepare(
        'INSERT INTO grafik_biezacy
            (id_pracownika, Data, nazwa_sluzby, godzina_rozpoczecia, miejsce_rozpoczecia,
             godzina_zakoczenia, miejsce_zakonczenia, firma, liczba_pojazdow, uwagi)
         VALUES (:user_id, :date, :service_name, :start_time, :start_place,
                 :end_time, :end_place, :company, :vehicle_count, :notes)'
    );
    $servicesToInsert = [];
    $isGaitImport = isset($_POST['gait_login'], $_POST['gait_password']);
    $isPdfImport = isset($_POST['pdf_services']);
    $isMpkPdfImport = isset($_POST['mpk_pdf_import']) && $_POST['mpk_pdf_import'] === '1';

    if (isset($_POST['service_type'])) {
        if ($_POST['service_type'] !== 'wodory') {
            throw new RuntimeException('Nieprawidłowy typ służby.');
        }

        $employmentStatement = $connection->prepare(
            'SELECT COUNT(*) FROM user_employments
             WHERE user_id = :user_id AND LOWER(TRIM(company)) = LOWER(:company)'
        );
        $employmentStatement->execute([
            'user_id' => $_SESSION['user_id'],
            'company' => 'Wróbel',
        ]);
        if ((int) $employmentStatement->fetchColumn() === 0) {
            throw new RuntimeException('Brak zatrudnienia w firmie Wróbel.');
        }

        $date = trim((string) ($_POST['date'] ?? ''));
        $startTime = trim((string) ($_POST['start_time'] ?? ''));
        $vehicleCount = filter_var(
            $_POST['vehicle_count'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 9999]]
        );
        $validDate = DateTime::createFromFormat('!Y-m-d', $date);
        $validStartTime = DateTime::createFromFormat('!H:i', $startTime);

        if (!$validDate || $validDate->format('Y-m-d') !== $date
            || !$validStartTime || $validStartTime->format('H:i') !== $startTime
            || $vehicleCount === false) {
            throw new RuntimeException('Nieprawidłowe dane służby serwisowej.');
        }

        $servicesToInsert[] = [
            'user_id' => $_SESSION['user_id'],
            'date' => $date,
            'service_name' => 'Wodory',
            'start_time' => $startTime,
            'start_place' => '-',
            'end_time' => $startTime,
            'end_place' => '-',
            'company' => 'Wróbel',
            'vehicle_count' => $vehicleCount,
        ];
    } elseif ($isGaitImport) {
        $gaitLogin = trim((string) $_POST['gait_login']);
        $gaitPassword = (string) $_POST['gait_password'];

        $settingsStatement = $connection->prepare(
            'SELECT gait_remember_credentials FROM users WHERE id = :id LIMIT 1'
        );
        $settingsStatement->execute(['id' => $_SESSION['user_id']]);
        $rememberAllowed = $settingsStatement->fetchColumn() !== 'no';

        if ($rememberAllowed && isset($_POST['remember_gait']) && $_POST['remember_gait'] === 'yes') {
            $_SESSION['gait_login'] = $gaitLogin;
            $_SESSION['gait_password'] = $gaitPassword;
            $rememberStatement = $connection->prepare(
                'UPDATE users SET gait_login = :login, gait_password = :password WHERE id = :id'
            );
            $rememberStatement->execute([
                'login' => $gaitLogin,
                'password' => $gaitPassword,
                'id' => $_SESSION['user_id'],
            ]);
        } else {
            unset($_SESSION['gait_login'], $_SESSION['gait_password']);
            $forgetStatement = $connection->prepare(
                'UPDATE users SET gait_login = NULL, gait_password = NULL WHERE id = :id'
            );
            $forgetStatement->execute(['id' => $_SESSION['user_id']]);
        }

        $syncResult = syncGaitServices($connection, (int) $_SESSION['user_id'], $gaitLogin, $gaitPassword);
        $result = $syncResult['overlap'] ? 'overlap-saved' : 'success';
        header(
            'Location: ' . applicationPath("pages/dodaj-sluzbe.html?result={$result}")
            . "&imported={$syncResult['imported']}&updated={$syncResult['updated']}"
            . "&gait_outdated={$syncResult['outdated']}"
            . "&gait_announcements={$syncResult['announcements_sync']}"
            . "&announcements={$syncResult['announcements_added']}",
            true,
            303
        );
        exit;
    } elseif ($isPdfImport) {
        $mpkEmployment = null;
        if ($isMpkPdfImport) {
            $employmentId = filter_var($_POST['mpk_employment_id'] ?? null, FILTER_VALIDATE_INT);
            if ($employmentId === false || $employmentId === null || $employmentId < 1) {
                throw new RuntimeException('Nie wybrano zatrudnienia MPK.');
            }

            $employmentStatement = $connection->prepare(
                'SELECT company, city, employee_number
                 FROM user_employments
                 WHERE id = :id AND user_id = :user_id
                 LIMIT 1'
            );
            $employmentStatement->execute([
                'id' => $employmentId,
                'user_id' => $_SESSION['user_id'],
            ]);
            $mpkEmployment = $employmentStatement->fetch();
            if ($mpkEmployment === false
                || stripos((string) $mpkEmployment['company'], 'mpk') === false
                || strcasecmp(trim((string) $mpkEmployment['city']), 'Poznań') !== 0
                || trim((string) $mpkEmployment['employee_number']) === '') {
                throw new RuntimeException('Wybrane zatrudnienie MPK nie ma poprawnego numeru służbowego.');
            }
        }

        $pdfServices = json_decode((string) $_POST['pdf_services'], true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($pdfServices) || $pdfServices === []) {
            throw new RuntimeException('Plik PDF nie zawiera służb.');
        }
        foreach ($pdfServices as $service) {
            $date = trim((string) ($service['date'] ?? ''));
            $serviceName = trim((string) ($service['service_name'] ?? ''));
            $startTime = trim((string) ($service['start_time'] ?? ''));
            $startPlace = trim((string) ($service['start_place'] ?? '-'));
            $endTime = trim((string) ($service['end_time'] ?? ''));
            $endPlace = trim((string) ($service['end_place'] ?? '-'));
            $company = $mpkEmployment !== null
                ? (string) $mpkEmployment['company']
                : trim((string) ($service['company'] ?? 'PDF'));
            $validDate = DateTime::createFromFormat('Y-m-d', $date);
            $validStartTime = DateTime::createFromFormat('H:i', $startTime);
            $validEndTime = DateTime::createFromFormat('H:i', $endTime);

            if (!$validDate || $validDate->format('Y-m-d') !== $date
                || !$validStartTime || !$validEndTime
                || $serviceName === '' || $startTime === '' || $endTime === '') {
                throw new RuntimeException('Nieprawidłowe dane w pliku PDF.');
            }

            $servicesToInsert[] = [
                'user_id' => $_SESSION['user_id'],
                'date' => $date,
                'service_name' => $serviceName,
                'start_time' => $startTime,
                'start_place' => $startPlace,
                'end_time' => $endTime,
                'end_place' => $endPlace,
                'company' => $company,
                'vehicle_count' => null,
            ];
        }
    } elseif (isset($_FILES['csv_file'])) {
        if ($_FILES['csv_file']['error'] !== UPLOAD_ERR_OK) {
            throw new RuntimeException('Nie udało się odczytać pliku CSV.');
        }

        $file = fopen($_FILES['csv_file']['tmp_name'], 'rb');
        if ($file === false) {
            throw new RuntimeException('Nie udało się otworzyć pliku CSV.');
        }

        $firstRow = fgetcsv($file, 0, ',');
        if ($firstRow === false) {
            throw new RuntimeException('Plik CSV jest pusty.');
        }

        $delimiter = count($firstRow) > 1 ? ',' : ';';
        if ($delimiter === ';') {
            rewind($file);
            $firstRow = fgetcsv($file, 0, ';');
        }

        $firstValue = strtolower(trim((string) ($firstRow[0] ?? '')));
        $hasHeader = str_contains($firstValue, 'data');
        if (!$hasHeader) {
            rewind($file);
        }

        $imported = 0;

        while (($row = fgetcsv($file, 0, $delimiter)) !== false) {
            if (count($row) < 7 || count(array_filter($row, static fn ($value) => trim((string) $value) !== '')) === 0) {
                continue;
            }

            [$date, $serviceName, $startTime, $startPlace, $endTime, $endPlace, $company] = array_map(
                static fn ($value): string => trim((string) $value),
                array_slice($row, 0, 7)
            );
            $validDate = DateTime::createFromFormat('Y-m-d', $date);
            $validStartTime = DateTime::createFromFormat('H:i', $startTime);
            $validEndTime = DateTime::createFromFormat('H:i', $endTime);

            if (
                !$validDate || $validDate->format('Y-m-d') !== $date
                || !$validStartTime || $validStartTime->format('H:i') !== $startTime
                || !$validEndTime || $validEndTime->format('H:i') !== $endTime
                || $serviceName === '' || $startPlace === '' || $endPlace === '' || $company === ''
            ) {
                throw new RuntimeException('Nieprawidłowe dane w pliku CSV.');
            }

            $servicesToInsert[] = [
                'user_id' => $_SESSION['user_id'],
                'date' => $date,
                'service_name' => $serviceName,
                'start_time' => $startTime,
                'start_place' => $startPlace,
                'end_time' => $endTime,
                'end_place' => $endPlace,
                'company' => $company,
                'vehicle_count' => null,
            ];
            $imported++;
        }

        fclose($file);
        if ($imported === 0) {
            throw new RuntimeException('Plik CSV nie zawiera danych.');
        }
    } else {
        $date = trim((string) ($_POST['date'] ?? ''));
        $serviceName = trim((string) ($_POST['service_name'] ?? ''));
        $startTime = trim((string) ($_POST['start_time'] ?? ''));
        $startPlace = trim((string) ($_POST['start_place'] ?? ''));
        $endTime = trim((string) ($_POST['end_time'] ?? ''));
        $endPlace = trim((string) ($_POST['end_place'] ?? ''));
        $company = trim((string) ($_POST['company'] ?? ''));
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
            throw new RuntimeException('Nieprawidłowe dane służby.');
        }

        $servicesToInsert[] = [
            'user_id' => $_SESSION['user_id'],
            'date' => $date,
            'service_name' => $serviceName,
            'start_time' => $startTime,
            'start_place' => $startPlace,
            'end_time' => $endTime,
            'end_place' => $endPlace,
            'company' => $company,
            'vehicle_count' => null,
            'notes' => $notes,
        ];
    }

    $existingStatement = $connection->prepare(
        'SELECT id, Data AS date, nazwa_sluzby AS service_name, godzina_rozpoczecia AS start_time,
            miejsce_rozpoczecia AS start_place, godzina_zakoczenia AS end_time,
            miejsce_zakonczenia AS end_place, firma AS company, liczba_pojazdow AS vehicle_count
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id'
    );
    $existingStatement->execute(['user_id' => $_SESSION['user_id']]);
    $existingServices = $existingStatement->fetchAll();

    $servicesToUpdate = [];
    $servicesToAdd = [];
    $updated = 0;

    foreach ($servicesToInsert as $service) {
        $servicesToAdd[] = $service;
    }

    $hasOverlap = false;
    foreach ($servicesToInsert as $index => $service) {
        foreach ($existingServices as $existingService) {
            if (isset($service['existing_id']) && (int) $service['existing_id'] === (int) $existingService['id']) {
                continue;
            }
            if (gaitServicesOverlap($service, $existingService)) {
                $hasOverlap = true;
            }
        }
        foreach (array_slice($servicesToInsert, $index + 1) as $pendingService) {
            if (gaitServicesOverlap($service, $pendingService)) {
                $hasOverlap = true;
            }
        }
    }

    $connection->beginTransaction();
    $updateStatement = $connection->prepare(
        'UPDATE grafik_biezacy
         SET Data = :date, nazwa_sluzby = :service_name, godzina_rozpoczecia = :start_time,
             miejsce_rozpoczecia = :start_place, godzina_zakoczenia = :end_time,
             miejsce_zakonczenia = :end_place, firma = :company
         WHERE id = :id AND id_pracownika = :user_id'
    );
    foreach ($servicesToInsert as $service) {
        if (isset($service['existing_id'])) {
            $updateStatement->execute([
                'date' => $service['date'],
                'service_name' => $service['service_name'],
                'start_time' => $service['start_time'],
                'start_place' => $service['start_place'],
                'end_time' => $service['end_time'],
                'end_place' => $service['end_place'],
                'company' => $service['company'],
                'id' => $service['existing_id'],
                'user_id' => $service['user_id'],
            ]);
            continue;
        }
        $statement->execute([
            'user_id' => $service['user_id'],
            'date' => $service['date'],
            'service_name' => $service['service_name'],
            'start_time' => $service['start_time'],
            'start_place' => $service['start_place'],
            'end_time' => $service['end_time'],
            'end_place' => $service['end_place'],
            'company' => $service['company'],
            'vehicle_count' => $service['vehicle_count'] ?? null,
            'notes' => $service['notes'] ?? null,
        ]);
    }

    $connection->commit();
    $imported = count($servicesToAdd);
    if (isset($_POST['service_type'])) {
        $result = $hasOverlap ? 'overlap-saved' : 'wodory-saved';
        header('Location: ' . applicationPath("pages/dodaj-sluzbe.html?result={$result}"), true, 303);
    } elseif (isset($_FILES['csv_file']) || $isGaitImport || $isPdfImport) {
        $result = $hasOverlap ? 'overlap-saved' : 'success';
        header('Location: ' . applicationPath("pages/dodaj-sluzbe.html?result={$result}&imported={$imported}&updated={$updated}"), true, 303);
    } else {
        $result = $hasOverlap ? 'overlap-saved' : 'success';
        header('Location: ' . applicationPath("pages/dodaj-sluzbe.html?result={$result}"), true, 303);
    }
    exit;
} catch (Throwable $exception) {
    if (isset($connection) && $connection->inTransaction()) {
        $connection->rollBack();
    }
    $result = 'error';
    if (isset($_POST['gait_login'])) {
        if (str_contains($exception->getMessage(), 'dane logowania')) {
            $result = 'gait-login-error';
        } elseif (str_contains($exception->getMessage(), 'połączenia')
            || str_contains($exception->getMessage(), 'odpowiedzi')
            || str_contains($exception->getMessage(), 'błąd HTTP')) {
            $result = 'gait-connection-error';
        } else {
            $result = 'gait-data-error';
        }
    } elseif ($isPdfImport) {
        $result = 'pdf-error';
    }
    header('Location: ' . applicationPath("pages/dodaj-sluzbe.html?result={$result}"), true, 303);
    exit;
}
