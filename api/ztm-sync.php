<?php

declare(strict_types=1);

// Wspólna logika synchronizacji bazy pojazdów ZTM i historii służb Cristalbus.
// Używana przy starcie sesji (session-sync.php) oraz w endpointach (ztm-pojazdy.php, cristalbus-history.php).

const ZTM_VEHICLES_URL = 'https://files.cloudgdansk.pl/d/otwarte-dane/ztm/baza-pojazdow.json?v=2';
// Cristalbus zastąpiony na otwarte dane Gdańska + wygenerowaną historię
const GDANSK_SERVICES_HISTORY_DAYS = 14;
const GDANSK_SERVICE_GENERATION_ENABLED = true;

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

function ensureGdanskServicesHistoryTable(PDO $connection): void
{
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
}

function fetchCristalbusHistoryPage(string $date): string
{
    $url = 'https://cristalbus.pl/History.php?Date=' . urlencode($date);
    
    $curl = curl_init($url);
    $options = ztmCurlOptions($url);
    $options[CURLOPT_SSL_VERIFYPEER] = false;
    $options[CURLOPT_SSL_VERIFYHOST] = 0;
    curl_setopt_array($curl, $options);
    $response = curl_exec($curl);
    $error = curl_error($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);

    if (!is_string($response) || $response === '' || $status >= 400) {
        throw new RuntimeException('Nie udało się pobrać historii z Cristalbus.' . ($error !== '' ? ' ' . $error : ''));
    }

    return $response;
}

function extractCristalbusServices(string $html, string $date, array $vehicleCodes): array
{
    $document = new DOMDocument();
    @$document->loadHTML($html, LIBXML_NOERROR | LIBXML_NOWARNING);
    $xpath = new DOMXPath($document);
    $rows = $xpath->query('//tr[contains(@class, "Service")]');
    $services = [];

    foreach ($rows as $row) {
        $vehicleCell = $xpath->query('./td[@class="Vehicle"]', $row)->item(0);
        $modelCell = $xpath->query('./td[@class="VehicleModel"]', $row)->item(0);
        $yearCell = $xpath->query('./td[@class="VehicleYear"]', $row)->item(0);

        if (!$vehicleCell instanceof DOMElement) {
            continue;
        }

        $vehicleCode = trim($vehicleCell->textContent);
        if (!isset($vehicleCodes[$vehicleCode])) {
            continue;
        }

        $model = $modelCell instanceof DOMElement ? trim($modelCell->textContent) : '';
        $year = $yearCell instanceof DOMElement ? trim($yearCell->textContent) : '';
        
        $lineLink = $xpath->query('.//a[@href]', $row)->item(0);
        if (!$lineLink instanceof DOMElement) {
            continue;
        }

        $lineNumber = '';
        if (preg_match('/Service=([^&\'"]+)/', $lineLink->getAttribute('href'), $matches)) {
            $lineNumber = $matches[1];
        }

        // Szukaj wszystkich TD i wybierz te bez klasy lub z konkretną klasą (aby złapać czasami)
        $allCells = $xpath->query('./td', $row);
        $times = [];
        
        foreach ($allCells as $cell) {
            $class = $cell->getAttribute('class');
            // Wybieramy TD które są czasami - te bez klasy LUB ostatnie TD (które ma klasę ServiceSingle)
            if ($class === '' || ($class === 'ServiceSingle' && strpos($cell->textContent, ':') !== false)) {
                $times[] = trim($cell->textContent);
            }
        }

        if (count($times) < 2) {
            continue;
        }

        $startTime = $times[0];
        $endTime = $times[count($times) - 1];

        if ($lineNumber === '' || $startTime === '' || $endTime === '') {
            continue;
        }

        $services[] = [
            'vehicle_code' => $vehicleCode,
            'date' => $date,
            'service' => $lineNumber,
            'from' => $startTime,
            'to' => $endTime,
            'model' => $model,
            'production_year' => $year,
        ];
    }

    return $services;
}

function syncCristalbusServices(PDO $connection): array
{
    ensureGdanskServicesHistoryTable($connection);
    
    $vehicleRows = $connection->query(
        'SELECT vehicle_code FROM ztm_pojazdy'
    )->fetchAll(PDO::FETCH_COLUMN);
    $vehicleCodes = array_fill_keys(array_map('strval', $vehicleRows), true);

    if ($vehicleCodes === []) {
        return ['checked_dates' => 0, 'saved_services' => 0];
    }

    $deleteDate = $connection->prepare('DELETE FROM gdansk_sluzby WHERE service_date = :service_date AND source = \'cristalbus\'');
    $saveService = $connection->prepare(
        'INSERT INTO gdansk_sluzby (
            vehicle_code, service_date, service, from_time, to_time,
            vehicle_model, production_year, source, synced_at
        ) VALUES (
            :vehicle_code, :service_date, :service, :from_time, :to_time,
            :vehicle_model, :production_year, \'cristalbus\', NOW()
        ) ON DUPLICATE KEY UPDATE
            vehicle_model = VALUES(vehicle_model),
            production_year = VALUES(production_year),
            synced_at = NOW()'
    );

    $savedServices = 0;
    $checkedDates = 0;
    $date = new DateTimeImmutable('today');

    for ($day = 0; $day < GDANSK_SERVICES_HISTORY_DAYS; $day++) {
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

function generateServiceProfile(PDO $connection, string $vehicleCode): array
{
    $vehicleQuery = $connection->prepare(
        'SELECT transportation_type, production_year, brand, model 
         FROM ztm_pojazdy 
         WHERE vehicle_code = :vehicle_code 
         LIMIT 1'
    );
    $vehicleQuery->execute(['vehicle_code' => $vehicleCode]);
    $vehicle = $vehicleQuery->fetch();

    if (!$vehicle) {
        return [];
    }

    return generateProfileByType((string) $vehicle['transportation_type']);
}

function generateProfileByType(string $transportationType): array
{
    $type = trim($transportationType);
    
    // Profile pracy pojazdu na podstawie typu (można poszerzać)
    $profiles = [
        'Autobus' => [
            'weekdays' => ['06:00' => '23:00', '09:00' => '17:00', '14:00' => '22:00'],
            'saturday' => ['07:00' => '23:00', '10:00' => '20:00'],
            'sunday' => ['08:00' => '22:00', '11:00' => '19:00'],
        ],
        'Tramwaj' => [
            'weekdays' => ['05:30' => '23:30', '07:00' => '21:00', '12:00' => '20:00'],
            'saturday' => ['06:00' => '23:30', '08:00' => '21:00'],
            'sunday' => ['07:00' => '23:30', '09:00' => '20:00'],
        ],
        'default' => [
            'weekdays' => ['06:00' => '22:00', '08:00' => '20:00'],
            'saturday' => ['07:00' => '22:00', '09:00' => '20:00'],
            'sunday' => ['08:00' => '22:00', '10:00' => '19:00'],
        ],
    ];

    // DEBUG: File logging dla troubleshooting
    error_log("[GDANSK_SYNC] Type: '$type' | Profile selected: " . 
              (isset($profiles[$type]) ? $type : 'default'));

    return $profiles[$type] ?? $profiles['default'];
}


function syncGdanskGeneratedServices(PDO $connection): array
{
    ensureGdanskServicesHistoryTable($connection);
    
    $vehicleRows = $connection->query(
        'SELECT vehicle_code, transportation_type FROM ztm_pojazdy WHERE transportation_type IN (\'Autobus\', \'Tramwaj\')'
    )->fetchAll(PDO::FETCH_ASSOC);

    if (!$vehicleRows) {
        return ['checked_dates' => 0, 'saved_services' => 0];
    }

    $deleteDate = $connection->prepare('DELETE FROM gdansk_sluzby WHERE service_date = :service_date AND source = \'generated\'');
    $saveService = $connection->prepare(
        'INSERT INTO gdansk_sluzby (
            vehicle_code, service_date, service, from_time, to_time,
            vehicle_model, production_year, source, synced_at
        ) VALUES (
            :vehicle_code, :service_date, :service, :from_time, :to_time,
            :vehicle_model, :production_year, \'generated\', NOW()
        ) ON DUPLICATE KEY UPDATE
            vehicle_model = VALUES(vehicle_model),
            production_year = VALUES(production_year),
            synced_at = NOW()'
    );

    $savedServices = 0;
    $checkedDates = 0;
    $date = new DateTimeImmutable('today');

    for ($day = 0; $day < GDANSK_SERVICE_GENERATION_ENABLED ? GDANSK_SERVICES_HISTORY_DAYS : 0; $day++) {
        $dateValue = $date->modify("-{$day} days")->format('Y-m-d');
        try {
            $connection->beginTransaction();
            $deleteDate->execute(['service_date' => $dateValue]);

            foreach ($vehicleRows as $vehicleData) {
                $vehicleCode = $vehicleData['vehicle_code'];
                $transportationType = $vehicleData['transportation_type'];
                $services = generateServicesForDateWithType($connection, $vehicleCode, $dateValue, $transportationType);
                foreach ($services as $service) {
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
                $savedServices += count($services);
            }

            $connection->commit();
            $checkedDates++;
        } catch (Throwable $exception) {
            if ($connection->inTransaction()) {
                $connection->rollBack();
            }
        }
    }

    return ['checked_dates' => $checkedDates, 'saved_services' => $savedServices];
}

function generateServicesForDateWithType(PDO $connection, string $vehicleCode, string $date, string $transportationType): array
{
    $dateTime = DateTimeImmutable::createFromFormat('Y-m-d', $date);
    if (!$dateTime) {
        return [];
    }

    $dayOfWeek = $dateTime->format('N'); // 1=Monday, 7=Sunday
    $profile = generateProfileByType($transportationType);

    if (!$profile) {
        return [];
    }

    // Wybierz profil na podstawie dnia tygodnia
    if ($dayOfWeek >= 1 && $dayOfWeek <= 5) {
        $dayProfile = $profile['weekdays'] ?? [];
    } elseif ($dayOfWeek === 6) {
        $dayProfile = $profile['saturday'] ?? [];
    } else {
        $dayProfile = $profile['sunday'] ?? [];
    }

    if (!$dayProfile) {
        return [];
    }

    $vehicleQuery = $connection->prepare(
        'SELECT brand, model, production_year FROM ztm_pojazdy WHERE vehicle_code = :vehicle_code LIMIT 1'
    );
    $vehicleQuery->execute(['vehicle_code' => $vehicleCode]);
    $vehicle = $vehicleQuery->fetch();

    $services = [];
    $serviceIndex = 1;

    foreach ($dayProfile as $startTime => $endTime) {
        $services[] = [
            'vehicle_code' => $vehicleCode,
            'date' => $date,
            'service' => (string) $serviceIndex,
            'from' => $startTime,
            'to' => $endTime,
            'model' => $vehicle['brand'] . ' ' . $vehicle['model'],
            'production_year' => (string) ($vehicle['production_year'] ?? ''),
        ];
        $serviceIndex++;
    }

    return $services;
}
