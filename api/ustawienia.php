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

try {
    $connection = databaseConnection();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $statement = $connection->prepare(
            'SELECT imie, nazwisko, login, share, gait_auto_sync, gait_remember_credentials, gait_login
             FROM users WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $_SESSION['user_id']]);
        $user = $statement->fetch();

        if ($user === false) {
            http_response_code(404);
            echo json_encode(['message' => 'Nie znaleziono użytkownika.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        echo json_encode([
            'imie' => $user['imie'],
            'nazwisko' => $user['nazwisko'],
            'login' => $user['login'],
            'share' => $user['share'],
            'gait_auto_sync' => $user['gait_auto_sync'],
            'gait_remember_credentials' => $user['gait_remember_credentials'],
            'has_gait_credentials' => $user['gait_login'] !== null && $user['gait_login'] !== '',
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
    $newPassword = (string) ($_POST['new_password'] ?? '');
    $share = isset($_POST['share']) && $_POST['share'] === 'yes' ? 'yes' : 'no';
    $gaitAutoSync = isset($_POST['gait_auto_sync']) && $_POST['gait_auto_sync'] === 'yes' ? 'yes' : 'no';
    $gaitRememberCredentials = isset($_POST['gait_remember_credentials']) && $_POST['gait_remember_credentials'] === 'yes' ? 'yes' : 'no';

    if ($firstName === '' || $lastName === '' || $login === '' || strlen($login) > 255 || strlen($newPassword) > 255) {
        header('Location: /Projekt%20graficon/pages/ustawienia.html?result=error', true, 303);
        exit;
    }

    $duplicate = $connection->prepare('SELECT COUNT(*) FROM users WHERE login = :login AND id <> :id');
    $duplicate->execute(['login' => $login, 'id' => $_SESSION['user_id']]);
    if ((int) $duplicate->fetchColumn() > 0) {
        header('Location: /Projekt%20graficon/pages/ustawienia.html?result=duplicate', true, 303);
        exit;
    }

    // Wyłączenie zapamiętywania danych GAiT natychmiast usuwa już zapisane dane logowania.
    $clearGaitCredentials = $gaitRememberCredentials === 'no' ? ', gait_login = NULL, gait_password = NULL' : '';

    if ($newPassword !== '') {
        $statement = $connection->prepare(
            "UPDATE users SET imie = :first_name, nazwisko = :last_name, login = :login,
             password = :password, share = :share, gait_auto_sync = :gait_auto_sync,
             gait_remember_credentials = :gait_remember_credentials{$clearGaitCredentials} WHERE id = :id"
        );
        $statement->execute([
            'first_name' => $firstName,
            'last_name' => $lastName,
            'login' => $login,
            'password' => password_hash($newPassword, PASSWORD_DEFAULT),
            'share' => $share,
            'gait_auto_sync' => $gaitAutoSync,
            'gait_remember_credentials' => $gaitRememberCredentials,
            'id' => $_SESSION['user_id'],
        ]);
    } else {
        $statement = $connection->prepare(
            "UPDATE users SET imie = :first_name, nazwisko = :last_name, login = :login,
             share = :share, gait_auto_sync = :gait_auto_sync,
             gait_remember_credentials = :gait_remember_credentials{$clearGaitCredentials} WHERE id = :id"
        );
        $statement->execute([
            'first_name' => $firstName,
            'last_name' => $lastName,
            'login' => $login,
            'share' => $share,
            'gait_auto_sync' => $gaitAutoSync,
            'gait_remember_credentials' => $gaitRememberCredentials,
            'id' => $_SESSION['user_id'],
        ]);
    }

    if ($gaitRememberCredentials === 'no') {
        unset($_SESSION['gait_login'], $_SESSION['gait_password']);
    }

    $_SESSION['user_name'] = "{$firstName} {$lastName}";
    $_SESSION['user_login'] = $login;
    header('Location: /Projekt%20graficon/pages/ustawienia.html?result=success', true, 303);
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się zapisać ustawień.'], JSON_UNESCAPED_UNICODE);
}
