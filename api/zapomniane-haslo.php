<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: ' . applicationPath('pages/zapomniane-haslo.html'), true, 303);
    exit;
}

$email = trim((string) ($_POST['email'] ?? ''));

if ($email === '' || strlen($email) > 255 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    header('Location: ' . applicationPath('pages/zapomniane-haslo.html?status=error'), true, 303);
    exit;
}

try {
    $connection = databaseConnection();

    $statement = $connection->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $statement->execute(['email' => $email]);
    $user = $statement->fetch();

    if ($user !== false) {
        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $expiresAt = (new DateTimeImmutable('+1 hour'))->format('Y-m-d H:i:s');

        $update = $connection->prepare(
            'UPDATE users SET reset_token_hash = :hash, reset_token_expires = :expires WHERE id = :id'
        );
        $update->execute(['hash' => $tokenHash, 'expires' => $expiresAt, 'id' => $user['id']]);

        $resetLink = 'http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')
            . applicationPath('pages/reset-hasla.html?token=' . urlencode($token));

        $subject = 'Reset hasła - Graficon';
        $message = "Aby zresetować hasło, kliknij poniższy link (ważny 1 godzinę):\n\n{$resetLink}\n\n"
            . "Jeśli to nie Ty prosiłeś/aś o reset hasła, zignoruj tę wiadomość.";
        $headers = "From: no-reply@graficon.local\r\nContent-Type: text/plain; charset=UTF-8";

        mail($email, $subject, $message, $headers);
    }

    // Zawsze ta sama odpowiedź, aby nie ujawniać czy dany e-mail istnieje w bazie.
    header('Location: ' . applicationPath('pages/zapomniane-haslo.html?status=sent'), true, 303);
    exit;
} catch (Throwable $exception) {
    header('Location: ' . applicationPath('pages/zapomniane-haslo.html?status=error'), true, 303);
    exit;
}
