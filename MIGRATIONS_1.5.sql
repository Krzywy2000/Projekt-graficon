-- Graficon 1.5: subskrypcje Web Push i rejestr wysłanych przypomnień.
-- Migracja jest bezpieczna do ponownego uruchomienia i nie usuwa istniejących danych.

CREATE TABLE IF NOT EXISTS service_reminder_subscriptions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    endpoint_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    endpoint TEXT NOT NULL,
    p256dh VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    auth VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    lead_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_service_reminder_endpoint_hash (endpoint_hash),
    KEY idx_service_reminder_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_reminder_dispatches (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    subscription_id BIGINT UNSIGNED NOT NULL,
    service_id BIGINT UNSIGNED NOT NULL,
    service_start DATETIME NOT NULL,
    lead_minutes SMALLINT UNSIGNED NOT NULL,
    status ENUM('pending', 'sent') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_service_reminder_dispatch (subscription_id, service_id, service_start, lead_minutes),
    KEY idx_service_reminder_dispatch_cleanup (status, created_at),
    KEY idx_service_reminder_service_start (service_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Weryfikacja: powinny być widoczne obie tabele oraz ich klucze.
SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('service_reminder_subscriptions', 'service_reminder_dispatches')
ORDER BY TABLE_NAME;
