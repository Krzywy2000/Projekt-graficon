<?php

declare(strict_types=1);

// Wspólna logika pobierania i scalania służb z podziałów GAiT, używana zarówno
// przy ręcznym imporcie (dodaj-sluzbe.php), jak i przy automatycznej synchronizacji po zalogowaniu.

// Lokalne instalacje MAMP/PHP często nie mają skonfigurowanego pakietu CA dla cURL.
function resolveGaitCaBundlePath(): ?string
{
    $candidates = [
        ini_get('curl.cainfo'),
        ini_get('openssl.cafile'),
        dirname(__DIR__, 3) . '/bin/apache/bin/cacert.pem',
    ];

    foreach ($candidates as $candidate) {
        if (is_string($candidate) && $candidate !== '' && is_file($candidate)) {
            return $candidate;
        }
    }

    return null;
}

function fetchGaitPageHtml(string $login, string $password): string
{
    $cookieFile = tempnam(sys_get_temp_dir(), 'gait_cookie_');
    $curl = curl_init('https://podzialy.gait.pl/index.php');
    $curlOptions = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_COOKIEJAR => $cookieFile,
        CURLOPT_COOKIEFILE => $cookieFile,
        CURLOPT_USERAGENT => 'Graficon/1.0',
        CURLOPT_REFERER => 'https://podzialy.gait.pl/',
        CURLOPT_TIMEOUT => 20,
        CURLOPT_SSL_VERIFYPEER => true,
    ];
    $caInfo = resolveGaitCaBundlePath();
    if ($caInfo !== null) {
        $curlOptions[CURLOPT_CAINFO] = $caInfo;
    }
    curl_setopt_array($curl, $curlOptions);
    curl_exec($curl);
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query(['konto' => $login, 'password' => $password]),
    ]);
    $html = curl_exec($curl);
    $curlError = curl_error($curl);
    curl_close($curl);
    if ($cookieFile !== false) {
        unlink($cookieFile);
    }
    if ($curlError !== '') {
        throw new RuntimeException("Brak połączenia z serwisem GAiT ({$curlError}).");
    }
    if (!is_string($html) || $html === '') {
        throw new RuntimeException('Brak odpowiedzi serwisu GAiT.');
    }
    if (preg_match('/Podales zle dane|Poda.{0,3}e.{0,3} zle dane/i', $html)) {
        throw new RuntimeException('Nieprawidłowe dane logowania GAiT.');
    }

    return $html;
}

function parseGaitServicesHtml(string $html): array
{
    $document = new DOMDocument();
    @$document->loadHTML($html);
    $services = [];

    // Kolejność kolumn w realnej tabeli GAiT: Data, Nr służbowy, Nazwisko i imię, Służba,
    // Początek służby, Godzina rozpoczęcia, Godzina zakończenia, Koniec służby, Czas trwania, Uwagi.
    $defaultColumns = [
        'date' => 0,
        'service_name' => 3,
        'start_place' => 4,
        'start_time' => 5,
        'end_time' => 6,
        'end_place' => 7,
    ];
    $headerNames = [
        'date' => 'data',
        'service_name' => 'służba',
        'start_place' => 'początek służby',
        'start_time' => 'godzina rozpoczęcia',
        'end_time' => 'godzina zakończenia',
        'end_place' => 'koniec służby',
    ];
    $columns = $defaultColumns;

    foreach ($document->getElementsByTagName('tr') as $tableRow) {
        $values = [];
        foreach ($tableRow->childNodes as $cell) {
            if (!in_array(strtolower($cell->nodeName), ['td', 'th'], true)) {
                continue;
            }
            $values[] = trim((string) preg_replace('/\s+/', ' ', $cell->textContent));
        }
        if ($values === []) {
            continue;
        }

        if (mb_strtolower($values[0]) === 'data' && count($values) === count($defaultColumns) + 4) {
            $headerMap = [];
            foreach ($values as $index => $header) {
                $headerMap[mb_strtolower($header)] = $index;
            }
            foreach ($headerNames as $key => $headerName) {
                if (isset($headerMap[$headerName])) {
                    $columns[$key] = $headerMap[$headerName];
                }
            }
            continue;
        }

        if (count($values) <= max($columns)) {
            continue;
        }

        $dateValue = $values[$columns['date']];
        if (!preg_match('/(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})/', $dateValue, $dateMatch)) {
            continue;
        }
        $date = DateTime::createFromFormat('Y-m-d', $dateMatch[1]) ?: DateTime::createFromFormat('d.m.Y', $dateMatch[1]);
        $startTime = $values[$columns['start_time']];
        $endTime = $values[$columns['end_time']];
        if (!$date
            || !preg_match('/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $startTime)
            || !preg_match('/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $endTime)) {
            continue;
        }

        $serviceName = $values[$columns['service_name']];
        if ($serviceName === '' || $serviceName === 'W' || ($startTime === '00:00:00' && $endTime === '00:00:00')) {
            continue;
        }

        $services[] = [
            'date' => $date->format('Y-m-d'),
            'service_name' => $serviceName,
            'start_place' => $values[$columns['start_place']] ?: '-',
            'start_time' => substr($startTime, 0, 5),
            'end_time' => substr($endTime, 0, 5),
            'end_place' => $values[$columns['end_place']] ?: '-',
            'company' => 'GAiT',
        ];
    }
    return $services;
}

// Wyciąga tabelę poleceń/komunikatów GAiT (Data | Nazwa polecenia | Numer polecenia | Link).
function parseGaitAnnouncementsHtml(string $html): array
{
    $document = new DOMDocument();
    @$document->loadHTML($html);
    $announcements = [];
    $inAnnouncementsTable = false;

    foreach ($document->getElementsByTagName('tr') as $tableRow) {
        $values = [];
        $fileUrl = '';
        foreach ($tableRow->childNodes as $cell) {
            if (!in_array(strtolower($cell->nodeName), ['td', 'th'], true)) {
                continue;
            }
            if ($fileUrl === '' && $cell instanceof DOMElement) {
                foreach ($cell->getElementsByTagName('a') as $link) {
                    $fileUrl = $link->getAttribute('href');
                    break;
                }
            }
            $values[] = trim((string) preg_replace('/\s+/', ' ', $cell->textContent));
        }
        if ($values === []) {
            continue;
        }

        if (count($values) === 4
            && mb_strtolower($values[0]) === 'data'
            && mb_strtolower($values[1]) === 'nazwa polecenia') {
            $inAnnouncementsTable = true;
            continue;
        }

        if (!$inAnnouncementsTable) {
            continue;
        }

        if (count($values) !== 4) {
            $inAnnouncementsTable = false;
            continue;
        }

        [$dateValue, $name, $number] = $values;
        $date = DateTime::createFromFormat('Y-m-d', $dateValue) ?: DateTime::createFromFormat('d.m.Y', $dateValue);
        if (!$date || $name === '') {
            continue;
        }

        $announcements[] = [
            'date' => $date->format('Y-m-d'),
            'name' => $name,
            'number' => $number,
            'file_url' => $fileUrl !== '' ? 'https://podzialy.gait.pl/' . ltrim($fileUrl, '/') : '',
        ];
    }
    return $announcements;
}

function fetchGaitServices(string $login, string $password): array
{
    return parseGaitServicesHtml(fetchGaitPageHtml($login, $password));
}

function isFutureGaitService(array $service): bool
{
    $serviceStart = new DateTime("{$service['date']} {$service['start_time']}");

    return $serviceStart > new DateTime();
}

function gaitServicesOverlap(array $first, array $second): bool
{
    $firstStart = new DateTime("{$first['date']} {$first['start_time']}");
    $firstEnd = new DateTime("{$first['date']} {$first['end_time']}");
    $secondStart = new DateTime("{$second['date']} {$second['start_time']}");
    $secondEnd = new DateTime("{$second['date']} {$second['end_time']}");

    if ($firstEnd <= $firstStart) {
        $firstEnd->modify('+1 day');
    }
    if ($secondEnd <= $secondStart) {
        $secondEnd->modify('+1 day');
    }

    return $firstStart < $secondEnd && $secondStart < $firstEnd;
}

// Tworzy tabelę na komunikaty/polecenia GAiT, jeśli jeszcze nie istnieje.
function ensureGaitAnnouncementsTable(PDO $connection): void
{
    static $ensured = false;
    if ($ensured) {
        return;
    }

    $connection->exec(
        'CREATE TABLE IF NOT EXISTS gait_komunikaty (
            id INT AUTO_INCREMENT PRIMARY KEY,
            id_pracownika INT NOT NULL,
            data_polecenia DATE NOT NULL,
            nazwa_polecenia VARCHAR(255) NOT NULL,
            numer_polecenia VARCHAR(150) NOT NULL,
            plik_url VARCHAR(500) NOT NULL,
            utworzono TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uniq_user_polecenie (id_pracownika, numer_polecenia)
        )'
    );

    $ensured = true;
}

// Zapisuje nowe komunikaty GAiT (pomija te już znane danemu użytkownikowi) i zwraca liczbę dodanych.
function syncGaitAnnouncements(PDO $connection, int $userId, array $announcements): int
{
    if ($announcements === []) {
        return 0;
    }

    ensureGaitAnnouncementsTable($connection);

    $insertStatement = $connection->prepare(
        'INSERT IGNORE INTO gait_komunikaty (id_pracownika, data_polecenia, nazwa_polecenia, numer_polecenia, plik_url)
         VALUES (:user_id, :date, :name, :number, :file_url)'
    );

    $added = 0;
    foreach ($announcements as $announcement) {
        $insertStatement->execute([
            'user_id' => $userId,
            'date' => $announcement['date'],
            'name' => $announcement['name'],
            'number' => $announcement['number'],
            'file_url' => $announcement['file_url'],
        ]);
        if ($insertStatement->rowCount() > 0) {
            $added++;
        }
    }

    return $added;
}

// Pobiera służby z GAiT i scala je z grafikiem użytkownika według reguł tradycyjnego importu:
// nowe wpisy są dodawane, przyszłe wpisy o zmienionych danych są aktualizowane, przeszłe nie są ruszane.
// Przy okazji tego samego zalogowania zapisuje też nowe komunikaty/polecenia GAiT.
function syncGaitServices(PDO $connection, int $userId, string $login, string $password): array
{
    $html = fetchGaitPageHtml($login, $password);
    $gaitServices = parseGaitServicesHtml($html);
    if ($gaitServices === []) {
        throw new RuntimeException('Nie znaleziono służb w podziałach GAiT.');
    }

    $announcementsAdded = syncGaitAnnouncements($connection, $userId, parseGaitAnnouncementsHtml($html));

    $servicesToInsert = [];
    foreach ($gaitServices as $service) {
        $servicesToInsert[] = array_merge($service, ['user_id' => $userId]);
    }

    $existingStatement = $connection->prepare(
        'SELECT id, Data AS date, nazwa_sluzby AS service_name, godzina_rozpoczecia AS start_time,
            miejsce_rozpoczecia AS start_place, godzina_zakoczenia AS end_time,
            miejsce_zakonczenia AS end_place, firma AS company
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id'
    );
    $existingStatement->execute(['user_id' => $userId]);
    $existingServices = $existingStatement->fetchAll();

    $servicesToUpdate = [];
    $servicesToAdd = [];

    foreach ($servicesToInsert as $service) {
        $matchedService = null;
        foreach ($existingServices as $existingService) {
            if ($existingService['date'] === $service['date']
                && $existingService['service_name'] === $service['service_name']) {
                $matchedService = $existingService;
                break;
            }
        }

        if ($matchedService === null) {
            $servicesToAdd[] = $service;
            continue;
        }

        if (!isFutureGaitService($matchedService)) {
            continue;
        }

        $sameData = $matchedService['start_time'] === $service['start_time']
            && $matchedService['start_place'] === $service['start_place']
            && $matchedService['end_time'] === $service['end_time']
            && $matchedService['end_place'] === $service['end_place']
            && $matchedService['company'] === $service['company'];

        if (!$sameData) {
            $service['existing_id'] = $matchedService['id'];
            $servicesToUpdate[] = $service;
        }
    }

    $servicesToApply = array_merge($servicesToAdd, $servicesToUpdate);

    $hasOverlap = false;
    foreach ($servicesToApply as $index => $service) {
        foreach ($existingServices as $existingService) {
            if (isset($service['existing_id']) && (int) $service['existing_id'] === (int) $existingService['id']) {
                continue;
            }
            if (gaitServicesOverlap($service, $existingService)) {
                $hasOverlap = true;
            }
        }
        foreach (array_slice($servicesToApply, $index + 1) as $pendingService) {
            if (gaitServicesOverlap($service, $pendingService)) {
                $hasOverlap = true;
            }
        }
    }

    $insertStatement = $connection->prepare(
        'INSERT INTO grafik_biezacy
            (id_pracownika, Data, nazwa_sluzby, godzina_rozpoczecia, miejsce_rozpoczecia,
             godzina_zakoczenia, miejsce_zakonczenia, firma)
         VALUES (:user_id, :date, :service_name, :start_time, :start_place,
                 :end_time, :end_place, :company)'
    );
    $updateStatement = $connection->prepare(
        'UPDATE grafik_biezacy
         SET Data = :date, nazwa_sluzby = :service_name, godzina_rozpoczecia = :start_time,
             miejsce_rozpoczecia = :start_place, godzina_zakoczenia = :end_time,
             miejsce_zakonczenia = :end_place, firma = :company
         WHERE id = :id AND id_pracownika = :user_id'
    );

    try {
        $connection->beginTransaction();
        foreach ($servicesToApply as $service) {
            if (isset($service['existing_id'])) {
                $updateStatement->execute([
                    'date' => $service['date'],
                    'service_name' => $service['service_name'],
                    'start_time' => $service['start_time'],
                    'start_place' => $service['start_place'],
                    'end_time' => $service['end_time'],
                    'end_place' => $service['end_place'],
                    'company' => $service['company'],
                    'id' => $service['existing_id'],
                    'user_id' => $service['user_id'],
                ]);
                continue;
            }
            $insertStatement->execute([
                'user_id' => $service['user_id'],
                'date' => $service['date'],
                'service_name' => $service['service_name'],
                'start_time' => $service['start_time'],
                'start_place' => $service['start_place'],
                'end_time' => $service['end_time'],
                'end_place' => $service['end_place'],
                'company' => $service['company'],
            ]);
        }
        $connection->commit();
    } catch (Throwable $exception) {
        if ($connection->inTransaction()) {
            $connection->rollBack();
        }
        throw $exception;
    }

    return [
        'imported' => count($servicesToAdd),
        'updated' => count($servicesToUpdate),
        'overlap' => $hasOverlap,
        'announcements_added' => $announcementsAdded,
    ];
}
