<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . applicationPath('pages/reset-hasla.html'), true, 303);
    exit;
}

$token = trim((string) ($_POST['token'] ?? ''));
$password = (string) ($_POST['password'] ?? '');
$passwordConfirmation = (string) ($_POST['password_confirmation'] ?? '');

if ($token === '' || strlen($password) < 8 || $password !== $passwordConfirmation) {
    header(
        'Location: ' . applicationPath('pages/reset-hasla.html?token=' . urlencode($token) . '&error=1'),
        true,
        303
    );
    exit;
}

try {
    $connection = databaseConnection();

    $tokenHash = hash('sha256', $token);

    $statement = $connection->prepare(
        'SELECT id FROM users WHERE reset_token_hash = :hash AND reset_token_expires > NOW() LIMIT 1'
    );
    $statement->execute(['hash' => $tokenHash]);
    $user = $statement->fetch();

    if ($user === false) {
        header('Location: ' . applicationPath('pages/reset-hasla.html?token=' . urlencode($token) . '&error=expired'), true, 303);
        exit;
    }

    $update = $connection->prepare(
        'UPDATE users SET password = :password, reset_token_hash = NULL, reset_token_expires = NULL WHERE id = :id'
    );
    $update->execute(['password' => password_hash($password, PASSWORD_DEFAULT), 'id' => $user['id']]);

    header('Location: ' . applicationPath('pages/logowanie.html?reset=success'), true, 303);
    exit;
} catch (Throwable $exception) {
    header('Location: ' . applicationPath('pages/reset-hasla.html?token=' . urlencode($token) . '&error=1'), true, 303);
    exit;
}
