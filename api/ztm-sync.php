<?php

declare(strict_types=1);

// Wspólna logika synchronizacji bazy pojazdów ZTM i historii służb Cristalbus.
// Używana przy starcie sesji (session-sync.php) oraz w endpointach (ztm-pojazdy.php, cristalbus-history.php).

const ZTM_VEHICLES_URL = 'https://files.cloudgdansk.pl/d/otwarte-dane/ztm/baza-pojazdow.json?v=2';
const CRISTALBUS_HISTORY_URL = 'https://cristalbus.pl/History.php?Date=';
const CRISTALBUS_HISTORY_DAYS = 14;

function ztmCaBundlePath(): ?string
{
    $candidates = [
        ini_get('curl.cainfo'),
        ini_get('openssl.cafile'),
        getenv('SSL_CERT_FILE'),
        getenv('CURL_CA_BUNDLE'),
        'C:/Program Files/Common Files/SSL/certs/ca-bundle.crt',
        dirname(__DIR__, 3) . '/bin/apache/bin/cacert.pem',
    ];

    foreach ($candidates as $candidate) {
        if (is_string($candidate) && $candidate !== '' && is_file($candidate)) {
            return $candidate;
        }
    }

    return null;
}

function ztmCurlOptions(string $url): array
{
    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_USERAGENT => 'Graficon/1.0',
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];

    // Preferujemy native CA Windows, bo lokalne pakiety CA w MAMP są nieaktualne.
    if (defined('CURLSSLOPT_NATIVE_CA')) {
        $options[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    } else {
        $caInfo = ztmCaBundlePath();
        if ($caInfo !== null) {
            $options[CURLOPT_CAINFO] = $caInfo;
        }
    }

    return $options;
}

function fetchZtmVehiclesRemote(): array
{
    if (!function_exists('curl_init')) {
        throw new RuntimeException('Brak obsługi cURL w PHP.');
    }

    $curl = curl_init(ZTM_VEHICLES_URL);
    curl_setopt_array($curl, ztmCurlOptions(ZTM_VEHICLES_URL));
    $response = curl_exec($curl);
    $error = curl_error($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);

    if (!is_string($response) || $response === '' || $status >= 400) {
        throw new RuntimeException('Nie udało się pobrać danych ZTM.' . ($error !== '' ? ' ' . $error : ''));
    }

    $payload = json_decode($response, true, 512, JSON_THROW_ON_ERROR);
    if (!isset($payload['results']) || !is_array($payload['results'])) {
        throw new RuntimeException('Nieprawidłowy format danych ZTM.');
    }

    return $payload['results'];
}

function ensureZtmVehiclesTable(PDO $connection): void
{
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

    $columns = $connection->query('SHOW COLUMNS FROM ztm_pojazdy')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('seat_type', $columns, true)) {
        $connection->exec('ALTER TABLE ztm_pojazdy ADD COLUMN seat_type VARCHAR(10) NULL AFTER production_year');
    }
}

function ztmTextValue(array $vehicle, string $key): string
{
    return trim((string) ($vehicle[$key] ?? ''));
}

function syncZtmVehicles(PDO $connection): array
{
    ensureZtmVehiclesTable($connection);
    $remoteVehicles = fetchZtmVehiclesRemote();
    $buses = array_values(array_filter(
        $remoteVehicles,
        static fn (array $vehicle): bool => (function (string $value): bool {
            $normalizedValue = function_exists('mb_strtolower') ? mb_strtolower($value) : strtolower($value);
            return $normalizedValue === 'autobus';
        })(ztmTextValue($vehicle, 'transportationType'))
    ));

    $statement = $connection->prepare(
        'INSERT INTO ztm_pojazdy (
            vehicle_code, carrier, transportation_type, vehicle_characteristics,
            brand, model, production_year, source_url, payload, synced_at
        ) VALUES (
            :vehicle_code, :carrier, :transportation_type, :vehicle_characteristics,
            :brand, :model, :production_year, :source_url, :payload, NOW()
        ) ON DUPLICATE KEY UPDATE
            carrier = VALUES(carrier),
            transportation_type = VALUES(transportation_type),
            vehicle_characteristics = VALUES(vehicle_characteristics),
            brand = VALUES(brand),
            model = VALUES(model),
            production_year = VALUES(production_year),
            source_url = VALUES(source_url),
            payload = VALUES(payload),
            synced_at = NOW()'
    );

    foreach ($buses as $vehicle) {
        $vehicleCode = ztmTextValue($vehicle, 'vehicleCode');
        if ($vehicleCode === '') {
            continue;
        }

        $statement->execute([
            'vehicle_code' => $vehicleCode,
            'carrier' => ztmTextValue($vehicle, 'carrirer'),
            'transportation_type' => ztmTextValue($vehicle, 'transportationType'),
            'vehicle_characteristics' => ztmTextValue($vehicle, 'vehicleCharacteristics'),
            'brand' => ztmTextValue($vehicle, 'brand'),
            'model' => ztmTextValue($vehicle, 'model'),
            'production_year' => isset($vehicle['productionYear']) && $vehicle['productionYear'] !== ''
                ? (int) $vehicle['productionYear']
                : null,
            'source_url' => ztmTextValue($vehicle, 'url'),
            'payload' => json_encode($vehicle, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
        ]);
    }

    return ['synced' => count($buses)];
}

function ensureCristalbusHistoryTable(PDO $connection): void
{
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
}

function fetchCristalbusHistoryPage(string $date): string
{
    if (!function_exists('curl_init')) {
        throw new RuntimeException('Brak obsługi cURL w PHP.');
    }

    $curl = curl_init(CRISTALBUS_HISTORY_URL . rawurlencode($date));
    $options = ztmCurlOptions(CRISTALBUS_HISTORY_URL . rawurlencode($date));
    // Cristalbus ma problematyczny certyfikat, więc wyłączamy weryfikację.
    $options[CURLOPT_SSL_VERIFYPEER] = false;
    $options[CURLOPT_SSL_VERIFYHOST] = 0;
    curl_setopt_array($curl, $options);
    $response = curl_exec($curl);
    $error = curl_error($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);

    if (!is_string($response) || $response === '' || $status >= 400) {
        throw new RuntimeException('Nie udało się pobrać historii Cristalbus.' . ($error !== '' ? ' ' . $error : ''));
    }

    return $response;
}

function extractCristalbusServices(string $html, string $date, array $vehicleCodes): array
{
    $document = new DOMDocument();
    @$document->loadHTML($html, LIBXML_NOERROR | LIBXML_NOWARNING);
    $xpath = new DOMXPath($document);
    $rows = $xpath->query('//table[@id="HistoryOnline"]//tr[contains(@class, "Service")]');
    $services = [];
    $currentVehicle = '';
    $currentModel = '';
    $currentYear = '';

    foreach ($rows as $row) {
        $vehicleCell = $xpath->query('./td[contains(concat(" ", normalize-space(@class), " "), " Vehicle ")]', $row)->item(0);
        if ($vehicleCell instanceof DOMElement) {
            $currentVehicle = trim($vehicleCell->textContent);
            $modelCell = $xpath->query('./td[contains(concat(" ", normalize-space(@class), " "), " VehicleModel ")]', $row)->item(0);
            $yearCell = $xpath->query('./td[contains(concat(" ", normalize-space(@class), " "), " VehicleYear ")]', $row)->item(0);
            $currentModel = $modelCell instanceof DOMElement ? trim($modelCell->textContent) : '';
            $currentYear = $yearCell instanceof DOMElement ? trim($yearCell->textContent) : '';
        }

        if (!isset($vehicleCodes[$currentVehicle])) {
            continue;
        }

        $cells = $xpath->query('./td', $row);
        if ($cells->length < 3) {
            continue;
        }
        $serviceCell = $cells->item($cells->length - 3);
        $service = $serviceCell instanceof DOMElement ? trim($serviceCell->textContent) : '';
        if ($service === '') {
            continue;
        }

        $services[] = [
            'vehicle_code' => $currentVehicle,
            'date' => $date,
            'service' => $service,
            'from' => trim($cells->item($cells->length - 2)->textContent),
            'to' => trim($cells->item($cells->length - 1)->textContent),
            'model' => $currentModel,
            'production_year' => $currentYear,
        ];
    }

    return $services;
}

function syncCristalbusServices(PDO $connection): array
{
    ensureCristalbusHistoryTable($connection);
    $vehicleRows = $connection->query(
        'SELECT vehicle_code FROM ztm_pojazdy WHERE transportation_type = \'Autobus\''
    )->fetchAll(PDO::FETCH_COLUMN);
    $vehicleCodes = array_fill_keys(array_map('strval', $vehicleRows), true);

    if ($vehicleCodes === []) {
        return ['checked_dates' => 0, 'saved_services' => 0];
    }

    $deleteDate = $connection->prepare('DELETE FROM cristalbus_sluzby WHERE service_date = :service_date');
    $saveService = $connection->prepare(
        'INSERT INTO cristalbus_sluzby (
            vehicle_code, service_date, service, from_time, to_time,
            vehicle_model, production_year, synced_at
        ) VALUES (
            :vehicle_code, :service_date, :service, :from_time, :to_time,
            :vehicle_model, :production_year, NOW()
        ) ON DUPLICATE KEY UPDATE
            vehicle_model = VALUES(vehicle_model),
            production_year = VALUES(production_year),
            synced_at = NOW()'
    );

    $savedServices = 0;
    $checkedDates = 0;
    $date = new DateTimeImmutable('today');

    for ($day = 0; $day < CRISTALBUS_HISTORY_DAYS; $day++) {
        $dateValue = $date->modify("-{$day} days")->format('Y-m-d');
        try {
            $history = extractCristalbusServices(fetchCristalbusHistoryPage($dateValue), $dateValue, $vehicleCodes);
            $connection->beginTransaction();
            $deleteDate->execute(['service_date' => $dateValue]);
            foreach ($history as $service) {
                $saveService->execute([
                    'vehicle_code' => $service['vehicle_code'],
                    'service_date' => $service['date'],
                    'service' => $service['service'],
                    'from_time' => $service['from'],
                    'to_time' => $service['to'],
                    'vehicle_model' => $service['model'],
                    'production_year' => $service['production_year'],
                ]);
            }
            $connection->commit();
            $savedServices += count($history);
            $checkedDates++;
        } catch (Throwable $exception) {
            if ($connection->inTransaction()) {
                $connection->rollBack();
            }
        }
    }

    return ['checked_dates' => $checkedDates, 'saved_services' => $savedServices];
}
