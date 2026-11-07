-- ============================================================================
-- GRAFICON v1.2 DATABASE MIGRATIONS
-- ============================================================================
-- 
-- Te migracje dodają nowe kolumny i tabele dla wersji 1.2
-- Uruchom je RAZ w bazie produkcyjnej
-- 
-- INSTRUKCJA:
-- 1. Zrób backup bazy: mysqldump -u root -p graficon > graficon_backup_v1.2.sql
-- 2. Uruchom migracje: mysql -u root -p graficon < MIGRATIONS_1.2.sql
-- 3. Sprawdź czy wszystko przeszło bez błędów
--
-- ============================================================================

-- ============================================================================
-- CZĘŚĆ 1: KOLUMNY DLA UŻYTKOWNIKÓW (users)
-- ============================================================================

-- Kolumna dla śledzenia widoczności changelogu (popup pokazywany po raz pierwszy)
ALTER TABLE users ADD COLUMN changelog_version_seen VARCHAR(20) NULL 
COMMENT 'Ostatnia widoczna wersja changelogu dla tego użytkownika';

-- Kolumna dla domyślnego pojazdu (ostatnio wybrany pojazd)
ALTER TABLE users ADD COLUMN default_vehicle_code VARCHAR(50) NULL 
COMMENT 'Kod pojazdu wybrany ostatnio przez użytkownika';

-- ============================================================================
-- CZĘŚĆ 2: KOLUMNY DLA GRAFIKU (grafik_biezacy)
-- ============================================================================

-- Dodatkowe notatki grafikowe (inne niż uwagi)
ALTER TABLE grafik_biezacy ADD COLUMN uwagi_grafikowe TEXT NULL AFTER uwagi 
COMMENT 'Dodatkowe notatki dotyczące grafiku służby';

-- Czas ostatniej aktualizacji z GAiT
ALTER TABLE grafik_biezacy ADD COLUMN gait_ostatnia_aktualizacja DATETIME NULL AFTER uwagi_grafikowe 
COMMENT 'Czas ostatniej aktualizacji danych z systemu GAiT';

-- Flaga czy dane są nieaktualne (zniknęły z podziałów)
ALTER TABLE grafik_biezacy ADD COLUMN gait_nieaktualna TINYINT(1) NOT NULL DEFAULT 0 AFTER gait_ostatnia_aktualizacja 
COMMENT 'Czy ta służba GAiT już nie istnieje w podziałach (1=tak, 0=nie)';

-- Liczba pojazdów przypisanych do służby
ALTER TABLE grafik_biezacy ADD COLUMN liczba_pojazdow SMALLINT UNSIGNED NULL AFTER firma 
COMMENT 'Liczba pojazdów zaangażowanych w tę służbę';

-- ============================================================================
-- CZĘŚĆ 3: NOWA TABELA - POJAZDY ZTM (ztm_pojazdy)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ztm_pojazdy (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL COMMENT 'Numer pojazdu (np. 1001)',
    carrier VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Operator/firma zarządzająca pojazdem',
    transportation_type VARCHAR(100) NOT NULL COMMENT 'Typ transportu (autobus, tramwaj, itp.)',
    vehicle_characteristics VARCHAR(100) NOT NULL DEFAULT '' COMMENT 'Charakterystyka pojazdu (niskopodłogowy, elektryczny, itp.)',
    brand VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Marka pojazdu (Solaris, Skoda, itp.)',
    model VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Model pojazdu',
    production_year SMALLINT NULL COMMENT 'Rok produkcji',
    seat_type VARCHAR(10) NULL COMMENT 'Typ siedzisk (siedzący, mieszany, itp.)',
    source_url VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'URL źródła danych o pojeździe',
    payload JSON NOT NULL COMMENT 'Pełne dane JSON z portalu ZTM',
    synced_at DATETIME NOT NULL COMMENT 'Czas ostatniej synchronizacji',
    PRIMARY KEY (id),
    UNIQUE KEY uq_ztm_vehicle_code (vehicle_code),
    KEY idx_ztm_transportation_type (transportation_type),
    KEY idx_ztm_synced (synced_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Baza pojazdów ZTM Gdańsk z otwartych danych';

-- ============================================================================
-- CZĘŚĆ 4: LEGACY TABELA - CRISTALBUS HISTORIA (zachowana dla kompatybilności)
-- ============================================================================

CREATE TABLE IF NOT EXISTS cristalbus_sluzby (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL COMMENT 'Numer pojazdu',
    service_date DATE NOT NULL COMMENT 'Data wykonania usługi',
    service VARCHAR(50) NOT NULL COMMENT 'Numer usługi/serwisu',
    from_time VARCHAR(10) NOT NULL COMMENT 'Godzina początkowa (HH:MM)',
    to_time VARCHAR(10) NOT NULL COMMENT 'Godzina końcowa (HH:MM)',
    vehicle_model VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Model pojazdu',
    production_year VARCHAR(10) NOT NULL DEFAULT '' COMMENT 'Rok produkcji',
    synced_at DATETIME NOT NULL COMMENT 'Czas synchronizacji',
    PRIMARY KEY (id),
    UNIQUE KEY uq_cristalbus_service (vehicle_code, service_date, service, from_time, to_time),
    KEY idx_cristalbus_vehicle_date (vehicle_code, service_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'LEGACY - Historia Cristalbus (nie jest już używana, zachowana dla bezpieczeństwa)';

-- ============================================================================
-- CZĘŚĆ 5: NOWA TABELA - HISTORIA GDAŃSKA (zastępuje Cristalbus)
-- ============================================================================

CREATE TABLE IF NOT EXISTS gdansk_sluzby (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL COMMENT 'Numer pojazdu',
    service_date DATE NOT NULL COMMENT 'Data wykonania usługi',
    service VARCHAR(50) NOT NULL COMMENT 'Numer usługi/serwisu',
    from_time VARCHAR(10) NOT NULL COMMENT 'Godzina początkowa (HH:MM)',
    to_time VARCHAR(10) NOT NULL COMMENT 'Godzina końcowa (HH:MM)',
    vehicle_model VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Model pojazdu',
    production_year VARCHAR(10) NOT NULL DEFAULT '' COMMENT 'Rok produkcji',
    source VARCHAR(50) NOT NULL DEFAULT 'generated' COMMENT 'Źródło danych (generated=wygenerowane, historic=historyczne)',
    synced_at DATETIME NOT NULL COMMENT 'Czas synchronizacji',
    PRIMARY KEY (id),
    UNIQUE KEY uq_gdansk_service (vehicle_code, service_date, service, from_time, to_time),
    KEY idx_gdansk_vehicle_date (vehicle_code, service_date),
    KEY idx_gdansk_source (source)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Historia usług pojazdów Gdańska - wygenerowana z profili i otwartych danych';

-- ============================================================================
-- CZĘŚĆ 6: NOWA TABELA - UWAGI DO POJAZDÓW (ztm_pojazdy_uwagi)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ztm_pojazdy_uwagi (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL COMMENT 'Numer pojazdu',
    user_id BIGINT UNSIGNED NOT NULL COMMENT 'Użytkownik który dodał uwagę',
    note TEXT NOT NULL COMMENT 'Treść uwagi',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Czas utworzenia uwagi',
    resolved_at DATETIME NULL COMMENT 'Czas rozwiązania problemu',
    resolved_by BIGINT UNSIGNED NULL COMMENT 'Użytkownik który rozwiązał problem',
    PRIMARY KEY (id),
    KEY idx_vehicle_notes (vehicle_code, created_at),
    KEY idx_user_notes (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Uwagi użytkowników do poszczególnych pojazdów (problemy, usterki, itp.)';

-- ============================================================================
-- CZĘŚĆ 7: NOWA TABELA - ZDJĘCIA POJAZDÓW (ztm_pojazdy_zdjecia)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ztm_pojazdy_zdjecia (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL COMMENT 'Numer pojazdu',
    uploaded_by BIGINT UNSIGNED NOT NULL COMMENT 'Użytkownik który wgrał zdjęcie',
    mime_type VARCHAR(50) NOT NULL COMMENT 'Typ MIME (image/jpeg, image/png, itp.)',
    file_name VARCHAR(255) NOT NULL COMMENT 'Nazwa pliku zdjęcia',
    image_data LONGBLOB NOT NULL COMMENT 'Binarne dane zdjęcia',
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Czas wgrania',
    PRIMARY KEY (id),
    UNIQUE KEY uq_vehicle_photo (vehicle_code),
    KEY idx_vehicle_photo_uploader (uploaded_by),
    KEY idx_vehicle_photo_date (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Zdjęcia pojazdów wgrywane przez użytkowników';

-- ============================================================================
-- CZĘŚĆ 8: NOWA TABELA - ZATRUDNIENIE (user_employments)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_employments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL COMMENT 'Użytkownik',
    company VARCHAR(255) NOT NULL COMMENT 'Nazwa firmy zatrudniającej',
    contract_type ENUM('umowa_zlecenie', 'umowa_o_prace') NOT NULL COMMENT 'Typ umowy (zlecenie lub o pracę)',
    employment_rate DECIMAL(5,4) NULL COMMENT 'Wymiar etatu (np. 1.0, 0.5, 0.875)',
    employment_pay_rate DECIMAL(10,2) NULL COMMENT 'Stawka wynagrodzenia za godzinę/serwis',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Czas dodania',
    PRIMARY KEY (id),
    KEY idx_user_employments (user_id),
    KEY idx_employment_company (company)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Dane zatrudnienia użytkownika - firmy i umowy';

-- ============================================================================
-- CZĘŚĆ 9: NOWA TABELA - PROJEKT GRAFIKU (grafik_projekt_sluzby)
-- ============================================================================

CREATE TABLE IF NOT EXISTS grafik_projekt_sluzby (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL COMMENT 'Użytkownik planujący',
    project_month CHAR(7) NOT NULL COMMENT 'Miesiąc projektu (YYYY-MM)',
    service_date DATE NOT NULL COMMENT 'Data służby w projekcie',
    company VARCHAR(255) NOT NULL COMMENT 'Nazwa firmy',
    start_time TIME NOT NULL COMMENT 'Godzina rozpoczęcia',
    end_time TIME NOT NULL COMMENT 'Godzina zakończenia',
    note VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Notatka do służby',
    remarks VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Dodatkowe uwagi do projektu',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Czas utworzenia',
    PRIMARY KEY (id),
    KEY idx_project_user_month (user_id, project_month),
    KEY idx_project_date (service_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT 'Projekt grafiku - zaplanowane służby na następny miesiąc';

-- ============================================================================
-- KONIEC MIGRACJI
-- ============================================================================

-- Wypisz komunikat podsumowania
SELECT 'Migracje v1.2 zostały zastosowane pomyślnie!' AS status;

-- Jeśli chcesz sprawdzić czy wszystkie tabele i kolumny są w porządku, uruchom:
-- SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'graficon' ORDER BY TABLE_NAME;
-- SHOW COLUMNS FROM ztm_pojazdy;
-- SHOW COLUMNS FROM user_employments;
-- itp.
