-- Graficon 1.6: opcjonalny numer służbowy przypisany do zatrudnienia.
-- Migracja jest bezpieczna do ponownego uruchomienia i nie zmienia istniejących danych.

SET @graficon_employee_number_column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'user_employments'
      AND COLUMN_NAME = 'employee_number'
);

SET @graficon_employee_number_migration = IF(
    @graficon_employee_number_column_exists = 0,
    'ALTER TABLE user_employments ADD COLUMN employee_number VARCHAR(50) NULL AFTER company',
    'SELECT ''Kolumna employee_number już istnieje'' AS status'
);
PREPARE graficon_employee_number_statement FROM @graficon_employee_number_migration;
EXECUTE graficon_employee_number_statement;
DEALLOCATE PREPARE graficon_employee_number_statement;

-- Sprawdzenie kolumny i jej typu po migracji.
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'user_employments'
  AND COLUMN_NAME = 'employee_number';
