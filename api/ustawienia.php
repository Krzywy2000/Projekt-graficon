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

function fetchDefaultVehicleOptions(PDO $connection): array
{
    try {
        return $connection->query(
            'SELECT vehicle_code, carrier, brand, model
             FROM ztm_pojazdy
             WHERE transportation_type = \'Autobus\'
             ORDER BY vehicle_code'
        )->fetchAll();
    } catch (PDOException $exception) {
        return [];
    }
}

function vehicleExists(PDO $connection, string $vehicleCode): bool
{
    $statement = $connection->prepare(
        'SELECT COUNT(*) FROM ztm_pojazdy
         WHERE vehicle_code = :vehicle_code AND transportation_type = \'Autobus\''
    );
    $statement->execute(['vehicle_code' => $vehicleCode]);
    return (int) $statement->fetchColumn() > 0;
}

try {
    $connection = databaseConnection();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $statement = $connection->prepare(
            'SELECT imie, nazwisko, login, email, share, gait_auto_sync, gait_remember_credentials, gait_login, default_vehicle_code
             FROM users WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $_SESSION['user_id']]);
        $user = $statement->fetch();

        if ($user === false) {
            http_response_code(404);
            echo json_encode(['message' => 'Nie znaleziono użytkownika.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $employments = $connection->prepare(
            'SELECT id, company, employee_number, city, contract_type, employment_rate, employment_pay_rate
             FROM user_employments
             WHERE user_id = :user_id
             ORDER BY company'
        );
        $employments->execute(['user_id' => $_SESSION['user_id']]);

        echo json_encode([
            'imie' => $user['imie'],
            'nazwisko' => $user['nazwisko'],
            'login' => $user['login'],
            'last_sync_at' => $_SESSION['data_sync_at'] ?? null,
            'sync_report' => $_SESSION['sync_status_report'] ?? null,
            'email' => $user['email'] ?? '',
            'share' => $user['share'],
            'gait_auto_sync' => $user['gait_auto_sync'],
            'gait_remember_credentials' => $user['gait_remember_credentials'],
            'has_gait_credentials' => $user['gait_login'] !== null && $user['gait_login'] !== '',
            'default_vehicle_code' => $user['default_vehicle_code'] ?? '',
            'vehicles' => fetchDefaultVehicleOptions($connection),
            'employments' => $employments->fetchAll(),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $firstName = trim((string) ($_POST['first_name'] ?? ''));
    $lastName = trim((string) ($_POST['last_name'] ?? ''));
    $login = trim((string) ($_POST['login'] ?? ''));
    $email = trim((string) ($_POST['email'] ?? ''));
    $newPassword = (string) ($_POST['new_password'] ?? '');
    $share = isset($_POST['share']) && $_POST['share'] === 'yes' ? 'yes' : 'no';
    $gaitAutoSync = isset($_POST['gait_auto_sync']) && $_POST['gait_auto_sync'] === 'yes' ? 'yes' : 'no';
    $gaitRememberCredentials = isset($_POST['gait_remember_credentials']) && $_POST['gait_remember_credentials'] === 'yes' ? 'yes' : 'no';
    $defaultVehicleCode = trim((string) ($_POST['default_vehicle_code'] ?? ''));

    if (strlen($defaultVehicleCode) > 50 || ($defaultVehicleCode !== '' && !vehicleExists($connection, $defaultVehicleCode))) {
        header('Location: ' . applicationPath('pages/ustawienia.html?result=error'), true, 303);
        exit;
    }

    if ($firstName === '' || $lastName === '' || $login === '' || strlen($login) > 255 || strlen($email) > 255
        || ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) || strlen($newPassword) > 255) {
        header('Location: ' . applicationPath('pages/ustawienia.html?result=error'), true, 303);
        exit;
    }

    $duplicate = $connection->prepare('SELECT COUNT(*) FROM users WHERE login = :login AND id <> :id');
    $duplicate->execute(['login' => $login, 'id' => $_SESSION['user_id']]);
    if ((int) $duplicate->fetchColumn() > 0) {
        header('Location: ' . applicationPath('pages/ustawienia.html?result=duplicate'), true, 303);
        exit;
    }

    $duplicateEmail = $connection->prepare('SELECT COUNT(*) FROM users WHERE email = :email AND id <> :id');
    $duplicateEmail->execute(['email' => $email !== '' ? $email : null, 'id' => $_SESSION['user_id']]);
    if ($email !== '' && (int) $duplicateEmail->fetchColumn() > 0) {
        header('Location: ' . applicationPath('pages/ustawienia.html?result=email-duplicate'), true, 303);
        exit;
    }

    $employmentPayRates = [];
    $employmentNumbers = [];
    foreach ($_POST['employment_company'] ?? [] as $index => $company) {
        $employeeNumber = trim((string) ($_POST['employment_employee_number'][$index] ?? ''));
        $employeeNumberLength = preg_match_all('/./us', $employeeNumber);
        if ($employeeNumberLength === false || $employeeNumberLength > 50) {
            header('Location: ' . applicationPath('pages/ustawienia.html?result=error'), true, 303);
            exit;
        }
        $employmentNumbers[$index] = $employeeNumber !== '' ? $employeeNumber : null;

        $payRate = trim((string) ($_POST['employment_pay_rate'][$index] ?? ''));
        if ($payRate === '') {
            $employmentPayRates[$index] = null;
            continue;
        }
        $normalizedPayRate = str_replace(',', '.', $payRate);
        if (!preg_match('/^\d{1,8}(?:\.\d{1,2})?$/', $normalizedPayRate)) {
            header('Location: ' . applicationPath('pages/ustawienia.html?result=error'), true, 303);
            exit;
        }
        $employmentPayRates[$index] = number_format((float) $normalizedPayRate, 2, '.', '');
    }

    // Wyłączenie zapamiętywania danych GAiT natychmiast usuwa już zapisane dane logowania.
    $clearGaitCredentials = $gaitRememberCredentials === 'no' ? ', gait_login = NULL, gait_password = NULL' : '';

    if ($newPassword !== '') {
        $statement = $connection->prepare(
            "UPDATE users SET imie = :first_name, nazwisko = :last_name, login = :login, email = :email,
             password = :password, share = :share, default_vehicle_code = :default_vehicle_code, gait_auto_sync = :gait_auto_sync,
             gait_remember_credentials = :gait_remember_credentials{$clearGaitCredentials} WHERE id = :id"
        );
        $statement->execute([
            'first_name' => $firstName,
            'last_name' => $lastName,
            'login' => $login,
            'email' => $email !== '' ? $email : null,
            'password' => password_hash($newPassword, PASSWORD_DEFAULT),
            'share' => $share,
            'default_vehicle_code' => $defaultVehicleCode !== '' ? $defaultVehicleCode : null,
            'gait_auto_sync' => $gaitAutoSync,
            'gait_remember_credentials' => $gaitRememberCredentials,
            'id' => $_SESSION['user_id'],
        ]);
    } else {
        $statement = $connection->prepare(
            "UPDATE users SET imie = :first_name, nazwisko = :last_name, login = :login, email = :email,
             share = :share, default_vehicle_code = :default_vehicle_code, gait_auto_sync = :gait_auto_sync,
             gait_remember_credentials = :gait_remember_credentials{$clearGaitCredentials} WHERE id = :id"
        );
        $statement->execute([
            'first_name' => $firstName,
            'last_name' => $lastName,
            'login' => $login,
            'email' => $email !== '' ? $email : null,
            'share' => $share,
            'default_vehicle_code' => $defaultVehicleCode !== '' ? $defaultVehicleCode : null,
            'gait_auto_sync' => $gaitAutoSync,
            'gait_remember_credentials' => $gaitRememberCredentials,
            'id' => $_SESSION['user_id'],
        ]);
    }

    if ($gaitRememberCredentials === 'no') {
        unset($_SESSION['gait_login'], $_SESSION['gait_password']);
    }

    // Zapisujemy firmy użytkownika — usuwamy stare i wstawiamy nowe.
    $connection->prepare('DELETE FROM user_employments WHERE user_id = :user_id')
        ->execute(['user_id' => $_SESSION['user_id']]);
    $employmentInsert = $connection->prepare(
        'INSERT INTO user_employments (user_id, company, employee_number, city, contract_type, employment_rate, employment_pay_rate)
         VALUES (:user_id, :company, :employee_number, :city, :contract_type, :employment_rate, :employment_pay_rate)'
    );
    foreach ($_POST['employment_company'] ?? [] as $index => $company) {
        $company = trim((string) $company);
        $city = trim((string) ($_POST['employment_city'][$index] ?? ''));
        $contractType = trim((string) ($_POST['employment_contract_type'][$index] ?? ''));
        $employmentRate = trim((string) ($_POST['employment_rate'][$index] ?? ''));
        if ($company === '' || $city === '' || !in_array($contractType, ['umowa_zlecenie', 'umowa_o_prace'], true)) {
            continue;
        }
        if ($contractType === 'umowa_zlecenie') {
            $employmentRate = null;
        } elseif ($employmentRate === 'custom') {
            $employmentRate = trim((string) ($_POST['employment_rate_custom'][$index] ?? ''));
            if ($employmentRate === '') {
                continue;
            }
            // Ułamek zwykły, np. 1/16
            if (preg_match('#^(\d+)\s*/\s*(\d+)$#', $employmentRate, $matches)) {
                $numerator = (int) $matches[1];
                $denominator = (int) $matches[2];
                if ($denominator === 0 || $numerator === 0 || $numerator > $denominator) {
                    continue;
                }
                $employmentRate = round($numerator / $denominator, 4);
            } elseif (is_numeric($employmentRate)) {
                $employmentRate = (float) $employmentRate;
                if ($employmentRate <= 0 || $employmentRate > 1) {
                    continue;
                }
            } else {
                continue;
            }
        } elseif ($employmentRate === '' || !is_numeric($employmentRate)) {
            continue;
        } else {
            $employmentRate = (float) $employmentRate;
            if ($employmentRate < 0 || $employmentRate > 1) {
                continue;
            }
        }
        $employmentInsert->execute([
            'user_id' => $_SESSION['user_id'],
            'company' => $company,
            'employee_number' => $employmentNumbers[$index] ?? null,
            'city' => $city,
            'contract_type' => $contractType,
            'employment_rate' => $employmentRate,
            'employment_pay_rate' => $employmentPayRates[$index] ?? null,
        ]);
    }

    $_SESSION['user_name'] = "{$firstName} {$lastName}";
    $_SESSION['user_login'] = $login;
    header('Location: ' . applicationPath('pages/ustawienia.html?result=success'), true, 303);
    exit;
} catch (Throwable $exception) {
    error_log('USTAWIENIA_API_ERROR: ' . $exception->getMessage());
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się zapisać ustawień.'], JSON_UNESCAPED_UNICODE);
}
