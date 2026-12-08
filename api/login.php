<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/gait-sync.php';
require_once __DIR__ . '/ztm-sync.php';

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . applicationPath('pages/logowanie.html'), true, 303);
    exit;
}

$login = trim((string) ($_POST['login'] ?? ''));
$password = (string) ($_POST['password'] ?? '');

if ($login === '' || $password === '') {
    header('Location: ' . applicationPath('pages/logowanie.html?error=1'), true, 303);
    exit;
}

try {
    $connection = databaseConnection();

    $statement = $connection->prepare(
        'SELECT id, imie, nazwisko, login, password, gait_login, gait_password, gait_auto_sync
         FROM users WHERE login = :login LIMIT 1'
    );
    $statement->execute(['login' => $login]);
    $user = $statement->fetch();

    $passwordIsValid = $user !== false && password_verify($password, $user['password']);
    $passwordNeedsMigration = $user !== false
        && !$passwordIsValid
        && hash_equals((string) $user['password'], $password);

    if (!$passwordIsValid && !$passwordNeedsMigration) {
        header('Location: ' . applicationPath('pages/logowanie.html?error=1'), true, 303);
        exit;
    }

    if ($passwordNeedsMigration) {
        $update = $connection->prepare('UPDATE users SET password = :password WHERE id = :id');
        $update->execute([
            'password' => password_hash($password, PASSWORD_DEFAULT),
            'id' => $user['id'],
        ]);
    }

    session_regenerate_id(true);
    $update = $connection->prepare('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = :id');
    $update->execute(['id' => $user['id']]);

    $_SESSION['user_id'] = $user['id'];
    $_SESSION['user_name'] = trim($user['imie'] . ' ' . $user['nazwisko']);
    $_SESSION['user_login'] = $user['login'];

    $redirectQuery = '';
    if ($user['gait_auto_sync'] === 'yes' && !empty($user['gait_login']) && !empty($user['gait_password'])) {
        $_SESSION['gait_login'] = $user['gait_login'];
        $_SESSION['gait_password'] = $user['gait_password'];
        try {
            $syncResult = syncGaitServices(
                $connection,
                (int) $user['id'],
                (string) $user['gait_login'],
                (string) $user['gait_password']
            );
            $status = $syncResult['overlap'] ? 'overlap' : 'success';
            $redirectQuery = '?gait_services=' . $status
                . '&imported=' . $syncResult['imported']
                . '&updated=' . $syncResult['updated']
                . '&gait_outdated=' . $syncResult['outdated']
                . '&gait_announcements=' . $syncResult['announcements_sync']
                . '&announcements=' . $syncResult['announcements_added'];
        } catch (Throwable $syncException) {
            $redirectQuery = '?gait_sync=error';
        }
    }

    // Synchronizacja bazy pojazdów ZTM i historii służb Cristalbus przy starcie sesji.
    try {
        $ztmResult = syncZtmVehicles($connection);
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'ztm_sync=success&ztm_count=' . $ztmResult['synced'];
    } catch (Throwable $ztmException) {
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'ztm_sync=error';
    }

    try {
        $cristalbusResult = syncCristalbusServices($connection);
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'cristalbus_sync=success&cristalbus_saved=' . $cristalbusResult['saved_services'];
    } catch (Throwable $cristalbusException) {
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'cristalbus_sync=error';
    }

    $syncAt = date(DATE_ATOM);
    $_SESSION['data_sync_at'] = $syncAt;
    $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'sync_at=' . rawurlencode($syncAt);
    header('Location: ' . applicationPath('index.html' . $redirectQuery), true, 303);
    exit;
} catch (PDOException $exception) {
    error_log('Błąd bazy danych podczas logowania. Kod: ' . $exception->getCode());
    http_response_code(500);
    echo 'Wystąpił błąd podczas logowania.';
}
