<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . applicationPath('pages/logowanie.html'), true, 303);
    exit;
}

$firstName = trim((string) ($_POST['first_name'] ?? ''));
$lastName = trim((string) ($_POST['last_name'] ?? ''));
$login = trim((string) ($_POST['login'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$password = (string) ($_POST['password'] ?? '');
$passwordConfirmation = (string) ($_POST['password_confirmation'] ?? '');

if ($firstName === '' || $lastName === '' || $login === '' || strlen($login) > 255
    || $email === '' || strlen($email) > 255 || filter_var($email, FILTER_VALIDATE_EMAIL) === false
    || strlen($password) < 8 || $password !== $passwordConfirmation) {
    header('Location: ' . applicationPath('pages/logowanie.html?register=error'), true, 303);
    exit;
}

try {
    $connection = databaseConnection();

    $duplicate = $connection->prepare('SELECT COUNT(*) FROM users WHERE login = :login OR email = :email');
    $duplicate->execute(['login' => $login, 'email' => $email]);
    if ((int) $duplicate->fetchColumn() > 0) {
        header('Location: ' . applicationPath('pages/logowanie.html?register=duplicate'), true, 303);
        exit;
    }

    $statement = $connection->prepare(
        'INSERT INTO users (imie, nazwisko, login, email, password, share)
         VALUES (:first_name, :last_name, :login, :email, :password, :share)'
    );
    $statement->execute([
        'first_name' => $firstName,
        'last_name' => $lastName,
        'login' => $login,
        'email' => $email,
        'password' => password_hash($password, PASSWORD_DEFAULT),
        'share' => 'no',
    ]);

    header('Location: ' . applicationPath('pages/logowanie.html?register=success'), true, 303);
    exit;
} catch (Throwable $exception) {
    header('Location: ' . applicationPath('pages/logowanie.html?register=error'), true, 303);
    exit;
}
