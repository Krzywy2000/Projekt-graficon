-- Data ostatniego udanego logowania w UTC. Istniejące wartości pozostają bez zmian.
-- Migrację można uruchomić ponownie w wybranej bazie danych.
SET @graficon_last_login_column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'last_login_at'
);

SET @graficon_last_login_migration = IF(
    @graficon_last_login_column_exists = 0,
    'ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL DEFAULT NULL',
    'SELECT ''Kolumna last_login_at już istnieje'' AS status'
);
PREPARE graficon_last_login_statement FROM @graficon_last_login_migration;
EXECUTE graficon_last_login_statement;
DEALLOCATE PREPARE graficon_last_login_statement;

-- Sprawdzenie kolumny i jej typu po migracji.
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'users'
  AND COLUMN_NAME = 'last_login_at';
