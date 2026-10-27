<?php

declare(strict_types=1);

function databaseConnection(): PDO
{
    static $connection;

    if ($connection instanceof PDO) {
        return $connection;
    }

    $connection = new PDO(
        'mysql:host=localhost;port=3306;dbname=graficon;charset=utf8mb4',
        'root',
        'root',
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );

    ensureUserAuthColumns($connection);

    return $connection;
}

// Dodaje brakujące kolumny wspierające adres e-mail i reset hasła bez ręcznej migracji SQL.
function ensureUserAuthColumns(PDO $connection): void
{
    static $ensured = false;

    if ($ensured) {
        return;
    }

    $columns = $connection->query('SHOW COLUMNS FROM users')->fetchAll(PDO::FETCH_COLUMN);

    if (!in_array('email', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL UNIQUE AFTER login');
    }

    if (!in_array('reset_token_hash', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN reset_token_hash VARCHAR(255) NULL');
    }

    if (!in_array('reset_token_expires', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN reset_token_expires DATETIME NULL');
    }

    if (!in_array('gait_login', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN gait_login VARCHAR(255) NULL');
    }

    if (!in_array('gait_password', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN gait_password VARCHAR(255) NULL');
    }

    if (!in_array('gait_auto_sync', $columns, true)) {
        $connection->exec("ALTER TABLE users ADD COLUMN gait_auto_sync VARCHAR(3) NOT NULL DEFAULT 'yes'");
    }

    if (!in_array('gait_remember_credentials', $columns, true)) {
        $connection->exec("ALTER TABLE users ADD COLUMN gait_remember_credentials VARCHAR(3) NOT NULL DEFAULT 'yes'");
    }

    if (!in_array('changelog_version_seen', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN changelog_version_seen VARCHAR(20) NULL');
    }

    $ensured = true;
}
