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
        'SELECT id, imie, nazwisko, login, password, gait_login, gait_password, gait_auto_sync, last_login_at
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
    $_SESSION['vehicle_notifications_since'] = $user['last_login_at'];

    $redirectQuery = '';
    $syncReport = [
        'gait_services' => $user['gait_auto_sync'] === 'yes' ? 'missing_credentials' : 'disabled',
        'gait_announcements' => 'skipped',
        'ztm_sync' => 'error',
        'cristalbus_sync' => 'error',
    ];
    if ($user['gait_auto_sync'] === 'yes' && !empty($user['gait_login']) && !empty($user['gait_password'])) {
        $_SESSION['gait_login'] = $user['gait_login'];
        $_SESSION['gait_password'] = $user['gait_password'];
        $syncReport['gait_services'] = 'error';
        $syncReport['gait_announcements'] = 'error';
        try {
            $syncResult = syncGaitServices(
                $connection,
                (int) $user['id'],
                (string) $user['gait_login'],
                (string) $user['gait_password']
            );
            $status = $syncResult['overlap'] ? 'overlap' : 'success';
            $syncReport['gait_services'] = $status;
            $syncReport['gait_announcements'] = $syncResult['announcements_sync'];
            $syncReport['imported'] = $syncResult['imported'];
            $syncReport['updated'] = $syncResult['updated'];
            $syncReport['announcements'] = $syncResult['announcements_added'];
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
        $syncReport['ztm_sync'] = 'success';
        $syncReport['ztm_count'] = $ztmResult['synced'];
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'ztm_sync=success&ztm_count=' . $ztmResult['synced'];
    } catch (Throwable $ztmException) {
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'ztm_sync=error';
    }

    try {
        $cristalbusResult = syncCristalbusServices($connection);
        $syncReport['cristalbus_sync'] = 'success';
        $syncReport['cristalbus_saved'] = $cristalbusResult['saved_services'];
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'cristalbus_sync=success&cristalbus_saved=' . $cristalbusResult['saved_services'];
    } catch (Throwable $cristalbusException) {
        $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'cristalbus_sync=error';
    }

    $syncAt = date(DATE_ATOM);
    $_SESSION['data_sync_at'] = $syncAt;
    $syncReport['sync_at'] = $syncAt;
    $_SESSION['sync_status_report'] = $syncReport;
    $redirectQuery .= ($redirectQuery === '' ? '?' : '&') . 'sync_at=' . rawurlencode($syncAt);
    header('Location: ' . applicationPath('index.html' . $redirectQuery), true, 303);
    exit;
} catch (PDOException $exception) {
    error_log('Błąd bazy danych podczas logowania. Kod: ' . $exception->getCode());
    http_response_code(500);
    echo 'Wystąpił błąd podczas logowania.';
}
