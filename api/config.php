<?php

declare(strict_types=1);

$vapidConfigPath = dirname(__DIR__, 2) . '/config/vapid.php';

if (is_file($vapidConfigPath)) {
    $vapidConfig = require $vapidConfigPath;

    if (is_array($vapidConfig)) {
        foreach ($vapidConfig as $name => $value) {
            if (is_string($name) && is_string($value)) {
                putenv($name . '=' . $value);
                $_ENV[$name] = $value;
            }
        }
    }
}

function applicationPath(string $path): string
{
    $scriptDirectory = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'));
    $basePath = dirname($scriptDirectory);
    $basePath = $basePath === '/' || $basePath === '.' ? '' : rtrim($basePath, '/');
    $basePath = $basePath === ''
        ? ''
        : '/' . implode('/', array_map(
            static fn (string $segment): string => rawurlencode(rawurldecode($segment)),
            explode('/', trim($basePath, '/'))
        ));

    return $basePath . '/' . ltrim($path, '/');
}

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
    ensureApplicationDataTables($connection);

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

    // Kolumna do śledzenia jaką wersję changelogu użytkownik już obejrzał
    // NULL = nigdy nie widział, '1.2' = widział wersję 1.2
    if (!in_array('changelog_version_seen', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN changelog_version_seen VARCHAR(20) NULL DEFAULT NULL');
    }

    if (!in_array('default_vehicle_code', $columns, true)) {
        $connection->exec('ALTER TABLE users ADD COLUMN default_vehicle_code VARCHAR(50) NULL');
    }

    $serviceColumns = $connection->query('SHOW COLUMNS FROM grafik_biezacy')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('uwagi_grafikowe', $serviceColumns, true)) {
        $connection->exec('ALTER TABLE grafik_biezacy ADD COLUMN uwagi_grafikowe TEXT NULL AFTER uwagi');
    }

    if (!in_array('gait_ostatnia_aktualizacja', $serviceColumns, true)) {
        $connection->exec('ALTER TABLE grafik_biezacy ADD COLUMN gait_ostatnia_aktualizacja DATETIME NULL AFTER uwagi_grafikowe');
    }

    if (!in_array('gait_nieaktualna', $serviceColumns, true)) {
        $connection->exec("ALTER TABLE grafik_biezacy ADD COLUMN gait_nieaktualna TINYINT(1) NOT NULL DEFAULT 0 AFTER gait_ostatnia_aktualizacja");
    }

    if (!in_array('liczba_pojazdow', $serviceColumns, true)) {
        $connection->exec('ALTER TABLE grafik_biezacy ADD COLUMN liczba_pojazdow SMALLINT UNSIGNED NULL AFTER firma');
    }

    $ensured = true;
}

function ensureApplicationDataTables(PDO $connection): void
{
    static $ensured = false;

    if ($ensured) {
        return;
    }

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            carrier VARCHAR(255) NOT NULL DEFAULT \'\',
            transportation_type VARCHAR(100) NOT NULL,
            vehicle_characteristics VARCHAR(100) NOT NULL DEFAULT \'\',
            brand VARCHAR(255) NOT NULL DEFAULT \'\',
            model VARCHAR(255) NOT NULL DEFAULT \'\',
            production_year SMALLINT NULL,
            seat_type VARCHAR(10) NULL,
            source_url VARCHAR(500) NOT NULL DEFAULT \'\',
            payload JSON NOT NULL,
            synced_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_ztm_vehicle_code (vehicle_code),
            KEY idx_ztm_transportation_type (transportation_type)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $vehicleColumns = $connection->query('SHOW COLUMNS FROM ztm_pojazdy')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('seat_type', $vehicleColumns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy ADD COLUMN seat_type VARCHAR(10) NULL AFTER production_year');
    }

    // Legacy: Cristalbus table (kept for backward compatibility, but no longer used)
    $connection->exec(
        'CREATE TABLE IF NOT EXISTS cristalbus_sluzby (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            service_date DATE NOT NULL,
            service VARCHAR(50) NOT NULL,
            from_time VARCHAR(10) NOT NULL,
            to_time VARCHAR(10) NOT NULL,
            vehicle_model VARCHAR(255) NOT NULL DEFAULT \'\',
            production_year VARCHAR(10) NOT NULL DEFAULT \'\',
            synced_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_cristalbus_service (vehicle_code, service_date, service, from_time, to_time),
            KEY idx_cristalbus_vehicle_date (vehicle_code, service_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    // New: Gdansk services history (generated from schedules based on vehicle type and weekday)
    $connection->exec(
        'CREATE TABLE IF NOT EXISTS gdansk_sluzby (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            service_date DATE NOT NULL,
            service VARCHAR(50) NOT NULL,
            from_time VARCHAR(10) NOT NULL,
            to_time VARCHAR(10) NOT NULL,
            vehicle_model VARCHAR(255) NOT NULL DEFAULT \'\',
            production_year VARCHAR(10) NOT NULL DEFAULT \'\',
            source VARCHAR(50) NOT NULL DEFAULT \'generated\',
            synced_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_gdansk_service (vehicle_code, service_date, service, from_time, to_time),
            KEY idx_gdansk_vehicle_date (vehicle_code, service_date),
            KEY idx_gdansk_source (source)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy_uwagi (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            note TEXT NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            resolved_at DATETIME NULL,
            resolved_by BIGINT UNSIGNED NULL,
            PRIMARY KEY (id),
            KEY idx_vehicle_notes (vehicle_code, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $noteColumns = $connection->query('SHOW COLUMNS FROM ztm_pojazdy_uwagi')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('resolved_at', $noteColumns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy_uwagi ADD COLUMN resolved_at DATETIME NULL AFTER created_at');
    }
    if (!in_array('resolved_by', $noteColumns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy_uwagi ADD COLUMN resolved_by BIGINT UNSIGNED NULL AFTER resolved_at');
    }

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS ztm_pojazdy_zdjecia (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            vehicle_code VARCHAR(50) NOT NULL,
            uploaded_by BIGINT UNSIGNED NOT NULL,
            mime_type VARCHAR(50) NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            image_data LONGBLOB NOT NULL,
            uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_vehicle_photo (vehicle_code),
            KEY idx_vehicle_photo_uploader (uploaded_by)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS user_employments (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            company VARCHAR(255) NOT NULL,
            employee_number VARCHAR(50) NULL,
            city VARCHAR(255) NOT NULL DEFAULT \'\',
            contract_type ENUM(\'umowa_zlecenie\', \'umowa_o_prace\') NOT NULL,
            employment_rate DECIMAL(3,2) NULL,
            employment_pay_rate DECIMAL(10,2) NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_user_employments (user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
    $employmentColumns = $connection->query('SHOW COLUMNS FROM user_employments')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('employee_number', $employmentColumns, true)) {
        $connection->exec('ALTER TABLE user_employments ADD COLUMN employee_number VARCHAR(50) NULL AFTER company');
    }
    if (!in_array('city', $employmentColumns, true)) {
        $connection->exec('ALTER TABLE user_employments ADD COLUMN city VARCHAR(255) NOT NULL DEFAULT \'\' AFTER company');
    }
    if (!in_array('employment_pay_rate', $employmentColumns, true)) {
        $connection->exec('ALTER TABLE user_employments ADD COLUMN employment_pay_rate DECIMAL(10,2) NULL AFTER employment_rate');
    }
    $employmentRateType = $connection->query("SHOW COLUMNS FROM user_employments LIKE 'employment_rate'")->fetch();
    if (is_array($employmentRateType) && stripos((string) $employmentRateType['Type'], 'decimal(3,2)') === 0) {
        $connection->exec('ALTER TABLE user_employments MODIFY employment_rate DECIMAL(5,4) NULL');
    }

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS grafik_projekt_sluzby (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            project_month CHAR(7) NOT NULL,
            service_date DATE NOT NULL,
            company VARCHAR(255) NOT NULL,
            start_time TIME NOT NULL,
            end_time TIME NOT NULL,
            note VARCHAR(255) NOT NULL DEFAULT \'\',
            remarks VARCHAR(500) NOT NULL DEFAULT \'\',
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_project_user_month (user_id, project_month)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
    $projectColumns = $connection->query('SHOW COLUMNS FROM grafik_projekt_sluzby')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('remarks', $projectColumns, true)) {
        $connection->exec('ALTER TABLE grafik_projekt_sluzby ADD COLUMN remarks VARCHAR(500) NOT NULL DEFAULT \'\' AFTER note');
    }

    $ensured = true;
}
