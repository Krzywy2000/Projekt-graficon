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
        getenv('SSL_CERT_FILE'),
        getenv('CURL_CA_BUNDLE'),
        '/etc/ssl/certs/ca-certificates.crt',
        '/etc/ssl/cert.pem',
        '/etc/pki/tls/certs/ca-bundle.crt',
        '/etc/pki/ca-trust/extracted/pem/tls-ca-bundle.pem',
        'C:/Program Files/Common Files/SSL/certs/ca-bundle.crt',
        'C:/Program Files/Common Files/SSL/cert.pem',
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
    if ($cookieFile === false) {
        throw new RuntimeException('Nie udało się utworzyć pliku cookies GAiT.');
    }

    if (function_exists('curl_init')) {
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
    } else {
        if (!function_exists('shell_exec')) {
            @unlink($cookieFile);
            throw new RuntimeException('Brak obsługi cURL w PHP i systemowego curl.exe.');
        }

        $curlBinary = 'C:\\Windows\\System32\\curl.exe';
        if (!is_file($curlBinary)) {
            @unlink($cookieFile);
            throw new RuntimeException('Nie znaleziono systemowego curl.exe.');
        }

        $postFile = tempnam(sys_get_temp_dir(), 'gait_post_');
        if ($postFile === false || file_put_contents($postFile, http_build_query(['konto' => $login, 'password' => $password])) === false) {
            @unlink($cookieFile);
            throw new RuntimeException('Nie udało się przygotować danych logowania GAiT.');
        }

        $quote = static fn (string $value): string => '"' . str_replace('"', '\\"', $value) . '"';
        $commonOptions = ' -L -A "Graficon/1.0" -e "https://podzialy.gait.pl/" --connect-timeout 20 --max-time 30 -k'
            . ' -b ' . $quote($cookieFile) . ' -c ' . $quote($cookieFile);
        $caOption = $caInfo = resolveGaitCaBundlePath();
        if ($caInfo !== null) {
            $caOption = ' --cacert ' . $quote($caInfo);
        } else {
            $caOption = '';
        }
        $binary = $quote($curlBinary);
        @shell_exec($binary . $commonOptions . $caOption . ' -sS "https://podzialy.gait.pl/index.php"');
        $html = @shell_exec($binary . $commonOptions . $caOption . ' -sS --data-binary "@' . $postFile . '" "https://podzialy.gait.pl/index.php"');
        $curlError = is_string($html) && $html !== '' ? '' : 'curl.exe nie zwrócił odpowiedzi.';
        @unlink($postFile);
    }

    @unlink($cookieFile);
    if ($curlError !== '') {
        throw new RuntimeException("Brak połączenia z serwisem GAiT ({$curlError}).");
    }
    if (!is_string($html) || $html === '') {
        throw new RuntimeException('Brak odpowiedzi serwisu GAiT.');
    }
    if (preg_match('/Kod HTTP 5\d\d|błąd HTTP 5\d\d|serwer nie mógł zrealizować/i', $html)) {
        throw new RuntimeException('Serwis GAiT zwrócił błąd HTTP.');
    }
    if (preg_match('/Podales zle dane|Poda.{0,3}e.{0,3} zle dane/i', $html)) {
        throw new RuntimeException('Nieprawidłowe dane logowania GAiT.');
    }

    return $html;
}

function parseGaitServicesHtml(string $html): array
{
    if (!class_exists('DOMDocument')) {
        return parseGaitServicesWithoutDom($html);
    }

    $document = new DOMDocument();
    @$document->loadHTML($html);
    $services = [];

    $normalizeHeader = static function (string $value): string {
        $lowerValue = function_exists('mb_strtolower') ? mb_strtolower($value) : strtolower(strtr($value, [
            'Ą' => 'ą', 'Ć' => 'ć', 'Ę' => 'ę', 'Ł' => 'ł', 'Ń' => 'ń', 'Ó' => 'ó',
            'Ś' => 'ś', 'Ź' => 'ź', 'Ż' => 'ż',
        ]));

        return trim((string) preg_replace('/\s+/', ' ', $lowerValue));
    };

    // Kolejność kolumn w realnej tabeli GAiT: Data, Nr służbowy, Nazwisko i imię, Służba,
    // Początek służby, Godzina rozpoczęcia, Godzina zakończenia, Koniec służby, Czas trwania, Uwagi.
    $defaultColumns = [
        'date' => 0,
        'service_name' => 3,
        'start_place' => 4,
        'start_time' => 5,
        'end_time' => 6,
        'end_place' => 7,
        'notes' => 9,
    ];
    $headerNames = [
        'date' => 'data',
        'service_name' => 'służba',
        'start_place' => 'początek służby',
        'start_time' => 'godzina rozpoczęcia',
        'end_time' => 'godzina zakończenia',
        'end_place' => 'koniec służby',
        'notes' => 'uwagi',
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

        $normalizedValues = array_map($normalizeHeader, $values);
        if (in_array('data', $normalizedValues, true)
            && (in_array('służba', $normalizedValues, true) || in_array('nazwa służby', $normalizedValues, true))) {
            $headerMap = [];
            foreach ($normalizedValues as $index => $header) {
                $headerMap[$header] = $index;
            }
            foreach ($headerNames as $key => $headerName) {
                $normalizedHeaderName = $normalizeHeader($headerName);
                if (isset($headerMap[$normalizedHeaderName])) {
                    $columns[$key] = $headerMap[$normalizedHeaderName];
                }
            }
            if (isset($headerMap['nazwa służby']) && !isset($headerMap['służba'])) {
                $columns['service_name'] = $headerMap['nazwa służby'];
            }
            continue;
        }

        $dateMatch = [];
        $dateIndex = $columns['date'];
        $dateValue = $values[$dateIndex] ?? '';
        if (!preg_match('/(\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4})/', $dateValue, $dateMatch)) {
            foreach ($values as $index => $value) {
                if (preg_match('/(\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4})/', $value, $dateMatch)) {
                    $dateIndex = $index;
                    $dateValue = $value;
                    break;
                }
            }
        }
        if (!isset($dateMatch[1])) {
            continue;
        }
        $dateValue = str_replace(['/', '.'], '-', $dateMatch[1]);
        $date = DateTime::createFromFormat('Y-m-d', $dateValue) ?: DateTime::createFromFormat('d-m-Y', $dateValue);
        $timeIndexes = [];
        foreach ($values as $index => $value) {
            if (preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $value)) {
                $timeIndexes[] = $index;
            }
        }
        if (count($timeIndexes) < 2) {
            continue;
        }
        $startIndex = $timeIndexes[0];
        $endIndex = $timeIndexes[1];
        $startTime = $values[$startIndex];
        $endTime = $values[$endIndex];
        if (preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $startTime, $startMatch)) {
            $startTime = $startMatch[0];
        }
        if (preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $endTime, $endMatch)) {
            $endTime = $endMatch[0];
        }
        if (!$date
            || !preg_match('/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $startTime)
            || !preg_match('/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $endTime)) {
            continue;
        }

        $serviceCandidates = array_slice($values, $dateIndex + 1, $startIndex - $dateIndex - 1);
        $serviceName = trim($values[$columns['service_name']] ?? '');
        if ($serviceName === '' || $serviceName === 'W' || !in_array($columns['service_name'], array_keys($values), true)) {
            $serviceName = '';
            foreach ($serviceCandidates as $candidate) {
                $candidate = trim($candidate);
                if ($candidate !== '' && preg_match('/\d/', $candidate) && !preg_match('/^\d+$/', $candidate)) {
                    $serviceName = $candidate;
                    break;
                }
            }
            if ($serviceName === '' && isset($serviceCandidates[0])) {
                $serviceName = trim($serviceCandidates[0]);
            }
        }
        $startPlace = trim($values[$columns['start_place']] ?? '');
        $endPlace = trim($values[$columns['end_place']] ?? '');
        $graphicNotes = trim($values[$columns['notes']] ?? '');
        if (preg_match('/^\d{1,3}:\d{2}(?::\d{2})?$/', $graphicNotes)) {
            $graphicNotes = '';
        }
        if ($startPlace === '' || $columns['start_place'] >= count($values) || $columns['start_place'] >= $startIndex) {
            $startPlace = trim($values[$startIndex - 1] ?? '');
        }
        if ($endPlace === '' || $columns['end_place'] >= count($values) || $columns['end_place'] <= $endIndex) {
            $endPlace = trim($values[$endIndex + 1] ?? '');
        }
        if ($graphicNotes === '' || $columns['notes'] >= count($values)) {
            $graphicNotes = trim($values[$endIndex + 3] ?? '');
        }
        if ($serviceName === '' || $serviceName === 'W' || ($startTime === '00:00:00' && $endTime === '00:00:00')) {
            continue;
        }

        $services[] = [
            'date' => $date->format('Y-m-d'),
            'service_name' => $serviceName,
            'start_place' => $startPlace ?: '-',
            'start_time' => substr($startTime, 0, 5),
            'end_time' => substr($endTime, 0, 5),
            'end_place' => $endPlace ?: '-',
            'graphic_notes' => $graphicNotes,
            'company' => 'GAiT',
        ];
    }
    return $services;
}

function parseGaitServicesWithoutDom(string $html): array
{
    $services = [];
    if (!preg_match_all('/<tr\b[^>]*>(.*?)<\/tr>/is', $html, $rows)) {
        return $services;
    }

    foreach ($rows[1] as $rowHtml) {
        if (!preg_match_all('/<(?:td|th)\b[^>]*>(.*?)<\/(?:td|th)>/is', $rowHtml, $cells)) {
            continue;
        }
        $values = array_map(
            static fn (string $value): string => trim((string) preg_replace(
                '/\s+/',
                ' ',
                html_entity_decode(strip_tags($value), ENT_QUOTES | ENT_HTML5, 'UTF-8')
            )),
            $cells[1]
        );
        $dateIndex = null;
        $dateMatch = [];
        foreach ($values as $index => $value) {
            if (preg_match('/(\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4})/', $value, $dateMatch)) {
                $dateIndex = $index;
                break;
            }
        }
        $timeIndexes = [];
        foreach ($values as $index => $value) {
            if (preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $value)) {
                $timeIndexes[] = $index;
            }
        }
        if ($dateIndex === null || count($timeIndexes) < 2) {
            continue;
        }
        $dateValue = str_replace(['/', '.'], '-', $dateMatch[1]);
        $date = DateTime::createFromFormat('Y-m-d', $dateValue) ?: DateTime::createFromFormat('d-m-Y', $dateValue);
        $startIndex = $timeIndexes[0];
        $endIndex = $timeIndexes[1];
        preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $values[$startIndex], $startMatch);
        preg_match('/(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?/', $values[$endIndex], $endMatch);
        $serviceCandidates = array_slice($values, $dateIndex + 1, $startIndex - $dateIndex - 1);
        $serviceName = '';
        foreach ($serviceCandidates as $candidate) {
            if ($candidate !== '' && preg_match('/\d/', $candidate) && !preg_match('/^\d+$/', $candidate)) {
                $serviceName = $candidate;
                break;
            }
        }
        if ($date === false || $serviceName === '' || $serviceName === 'W') {
            continue;
        }
        $services[] = [
            'date' => $date->format('Y-m-d'),
            'service_name' => $serviceName,
            'start_place' => trim($values[$startIndex - 1] ?? '-') ?: '-',
            'start_time' => substr($startMatch[0] ?? '', 0, 5),
            'end_time' => substr($endMatch[0] ?? '', 0, 5),
            'end_place' => trim($values[$endIndex + 1] ?? '-') ?: '-',
            'graphic_notes' => preg_match('/^\d{1,3}:\d{2}(?::\d{2})?$/', trim($values[$endIndex + 2] ?? ''))
                ? trim($values[$endIndex + 3] ?? '')
                : trim($values[$endIndex + 2] ?? ''),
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
    $headerMap = []; // Mapa indeksów kolumn
    $totalRows = 0;
    $skippedNoHeaders = 0;
    $skippedNoColumns = 0;
    $parsedCount = 0;

    foreach ($document->getElementsByTagName('tr') as $tableRow) {
        $totalRows++;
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

        // Jeśli jeszcze nie znaleźliśmy nagłówków, szukaj je
        if (empty($headerMap)) {
            $normalizedValues = array_map(
                static fn (string $value): string => function_exists('mb_strtolower') ? mb_strtolower($value) : strtolower($value),
                $values
            );
            
            // Szukaj "data" i "nazwa polecenia" w nagłówkach niezależnie od pozycji
            if (in_array('data', $normalizedValues, true) && 
                (in_array('nazwa polecenia', $normalizedValues, true) || in_array('nazwa komunikatu', $normalizedValues, true))) {
                // Zapisz indeksy kolumn
                foreach ($normalizedValues as $idx => $val) {
                    if ($val === 'data') {
                        $headerMap['date'] = $idx;
                    } elseif ($val === 'nazwa polecenia' || $val === 'nazwa komunikatu') {
                        $headerMap['name'] = $idx;
                    } elseif ($val === 'numer polecenia' || $val === 'numer komunikatu' || strpos($val, 'numer') !== false) {
                        $headerMap['number'] = $idx;
                    }
                }
                if (!isset($headerMap['number'])) {
                    $headerMap['number'] = 2; // Domyślnie 3-ta kolumna
                }
                error_log('PARSER: Found headers at row ' . $totalRows . ': ' . json_encode($headerMap));
            } else {
                $skippedNoHeaders++;
            }
            continue;
        }

        // Sprawdzaj, czy mamy wystarczającą liczbę kolumn
        $maxIdx = max($headerMap['date'] ?? 0, $headerMap['name'] ?? 0, $headerMap['number'] ?? 0);
        if (count($values) <= $maxIdx) {
            $skippedNoColumns++;
            error_log('PARSER: Skipping row ' . $totalRows . ' - not enough columns. Have ' . count($values) . ', need >' . $maxIdx . '. Values: ' . implode(' | ', array_slice($values, 0, 5)));
            continue;
        }

        $dateValue = $values[$headerMap['date']] ?? '';
        $name = $values[$headerMap['name']] ?? '';
        $number = $values[$headerMap['number']] ?? '';

        $date = DateTime::createFromFormat('Y-m-d', $dateValue) ?: DateTime::createFromFormat('d.m.Y', $dateValue);
        if (!$date || $name === '') {
            error_log('PARSER: Skipping row ' . $totalRows . ' - invalid date or empty name. Date="' . $dateValue . '", Name="' . $name . '"');
            continue;
        }

        $parsedCount++;
        $announcement = [
            'date' => $date->format('Y-m-d'),
            'name' => $name,
            'number' => $number,
            'file_url' => $fileUrl !== '' ? 'https://podzialy.gait.pl/' . ltrim($fileUrl, '/') : '',
        ];
        
        // Log tylko jeśli data jest z listopada
        if (strpos($announcement['date'], '2026-11') === 0) {
            error_log('PARSER: Extracted announcement (Nov 2026): ' . json_encode($announcement));
        }
        
        $announcements[] = $announcement;
    }
    
    error_log('PARSER: Total rows=' . $totalRows . ', Parsed=' . $parsedCount . ', SkippedNoHeaders=' . $skippedNoHeaders . ', SkippedNoColumns=' . $skippedNoColumns);
    return $announcements;
}

function fetchGaitServices(string $login, string $password): array
{
    return parseGaitServicesHtml(fetchGaitPageHtml($login, $password));
}

function isCurrentOrFutureGaitService(array $service): bool
{
    $serviceDate = DateTime::createFromFormat('!Y-m-d', $service['date']);
    if ($serviceDate === false) {
        return false;
    }

    $today = new DateTime('today');
    if ($serviceDate > $today) {
        return true;
    }
    if ($serviceDate < $today) {
        return false;
    }

    $serviceStart = new DateTime("{$service['date']} {$service['start_time']}");
    $serviceEnd = new DateTime("{$service['date']} {$service['end_time']}");
    if ($serviceEnd <= $serviceStart) {
        $serviceEnd->modify('+1 day');
    }

    return $serviceEnd >= new DateTime();
}

function gaitServicesOverlap(array $first, array $second): bool
{
    $firstStart = new DateTime("{$first['date']} {$first['start_time']}");
    $firstEnd = new DateTime("{$first['date']} {$first['end_time']}");
    $secondStart = new DateTime("{$second['date']} {$second['start_time']}");
    $secondEnd = new DateTime("{$second['date']} {$second['end_time']}");

    if (isset($first['vehicle_count']) && $first['vehicle_count'] !== null) {
        $firstEnd->modify('+1 minute');
    } elseif ($firstEnd <= $firstStart) {
        $firstEnd->modify('+1 day');
    }
    if (isset($second['vehicle_count']) && $second['vehicle_count'] !== null) {
        $secondEnd->modify('+1 minute');
    } elseif ($secondEnd <= $secondStart) {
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
            INDEX idx_user_data (id_pracownika, data_polecenia),
            INDEX idx_number (numer_polecenia)
        )'
    );

    // Dla baz danych ze starą strukturą: spróbuj usunąć starą UNIQUE KEY
    try {
        $connection->exec('ALTER TABLE gait_komunikaty DROP INDEX uniq_user_polecenie');
    } catch (PDOException $e) {
        // Ignoruj błąd - index może nie istnieć
    }

    $ensured = true;
}

// Zapisuje nowe komunikaty GAiT, pomijając wpisy już zapisane przez dowolnego użytkownika.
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
    $existsStatement = $connection->prepare(
        'SELECT 1
         FROM gait_komunikaty
         WHERE (numer_polecenia <> "" AND numer_polecenia = :number AND data_polecenia = :date)
            OR (numer_polecenia = ""
                AND data_polecenia = :date
                AND nazwa_polecenia = :name
                AND plik_url = :file_url)
         LIMIT 1'
    );

    $added = 0;
    $skipped = 0;
    error_log('SYNC_ANNOUNCEMENTS: Starting with ' . count($announcements) . ' announcements from parser');
    
    foreach ($announcements as $idx => $announcement) {
        error_log('SYNC_ANNOUNCEMENTS: Processing announcement #' . ($idx + 1) . ': Date=' . $announcement['date'] . ', Num=' . $announcement['number']);
        
        $parameters = [
            'date' => $announcement['date'],
            'name' => $announcement['name'],
            'number' => $announcement['number'],
            'file_url' => $announcement['file_url'],
        ];
        
        try {
            $existsStatement->execute($parameters);
            $existsRow = $existsStatement->fetchColumn();
            
            // Log duplikat check dla wszystkich z listopada
            if (strpos($announcement['date'], '2026-11') === 0) {
                error_log('SYNC_ANNOUNCEMENTS: Duplicate check for #' . ($idx + 1) . ': Date=' . $announcement['date'] . ', Number=' . $announcement['number'] . ' => ' . ($existsRow !== false ? 'EXISTS' : 'NOT EXISTS'));
            }
        } catch (Exception $e) {
            error_log('SYNC_ANNOUNCEMENTS: ERROR during duplicate check #' . ($idx + 1) . ': ' . $e->getMessage());
            continue;
        }
        
        if ($existsRow !== false) {
            $skipped++;
            if (strpos($announcement['date'], '2026-11') === 0) {
                error_log('SYNC_ANNOUNCEMENTS: Skipping duplicate #' . ($idx + 1) . ': ' . json_encode($announcement));
            }
            continue;
        }

        $insertStatement->execute(array_merge(
            ['user_id' => $userId],
            $parameters
        ));
        if ($insertStatement->rowCount() > 0) {
            $added++;
            if (strpos($announcement['date'], '2026-11') === 0) {
                error_log('SYNC_ANNOUNCEMENTS: Added #' . ($idx + 1) . ': ' . json_encode($announcement));
            }
        }
    }
    
    error_log('SYNC_ANNOUNCEMENTS: Finished - Added=' . $added . ', Skipped=' . $skipped);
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

    $announcementsAdded = 0;
    $announcementsSyncStatus = 'success';
    try {
        $announcementsAdded = syncGaitAnnouncements($connection, $userId, parseGaitAnnouncementsHtml($html));
    } catch (Throwable $announcementException) {
        $announcementsSyncStatus = 'error';
        error_log('SYNC_GAiT_ANNOUNCEMENTS_EXCEPTION: ' . $announcementException->getMessage() . ' at ' . $announcementException->getFile() . ':' . $announcementException->getLine());
    }

    $servicesToInsert = [];
    foreach ($gaitServices as $service) {
        if (!isCurrentOrFutureGaitService($service)) {
            continue;
        }
        $servicesToInsert[] = array_merge($service, ['user_id' => $userId]);
    }

    $existingStatement = $connection->prepare(
        'SELECT id, Data AS date, nazwa_sluzby AS service_name, godzina_rozpoczecia AS start_time,
            miejsce_rozpoczecia AS start_place, godzina_zakoczenia AS end_time,
            miejsce_zakonczenia AS end_place, firma AS company, liczba_pojazdow AS vehicle_count,
            uwagi_grafikowe AS graphic_notes,
            gait_ostatnia_aktualizacja AS gait_updated_at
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

        if (!isCurrentOrFutureGaitService([
            'date' => $matchedService['date'],
            'start_time' => $matchedService['start_time'],
            'end_time' => $matchedService['end_time'],
        ])) {
            continue;
        }

        $sameData = $matchedService['start_time'] === $service['start_time']
            && $matchedService['start_place'] === $service['start_place']
            && $matchedService['end_time'] === $service['end_time']
            && $matchedService['end_place'] === $service['end_place']
            && $matchedService['company'] === $service['company']
            && ($matchedService['graphic_notes'] ?? '') === ($service['graphic_notes'] ?? '');

        if (!$sameData) {
            $service['existing_id'] = $matchedService['id'];
            $servicesToUpdate[] = $service;
        }
    }

    $servicesToApply = array_merge($servicesToAdd, $servicesToUpdate);

    // Służby aktualne/przyszłe z firmy GAiT, które były wcześniej importowane z podziałów
    // (mają timestamp), ale zniknęły z nich, oznaczamy jako nieaktualne.
    $outdatedIds = [];
    $activeIds = [];
    foreach ($existingServices as $existingService) {
        if ($existingService['gait_updated_at'] === null) {
            continue;
        }
        if (strcasecmp(trim((string) $existingService['company']), 'GAiT') !== 0) {
            continue;
        }
        if (!isCurrentOrFutureGaitService([
            'date' => $existingService['date'],
            'start_time' => $existingService['start_time'],
            'end_time' => $existingService['end_time'],
        ])) {
            continue;
        }
        $stillPresent = false;
        foreach ($gaitServices as $gaitService) {
            if ($gaitService['date'] === $existingService['date']
                && $gaitService['service_name'] === $existingService['service_name']) {
                $stillPresent = true;
                break;
            }
        }
        if ($stillPresent) {
            $activeIds[] = (int) $existingService['id'];
        } else {
            $outdatedIds[] = (int) $existingService['id'];
        }
    }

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
             godzina_zakoczenia, miejsce_zakonczenia, firma, uwagi_grafikowe, gait_ostatnia_aktualizacja, gait_nieaktualna)
         VALUES (:user_id, :date, :service_name, :start_time, :start_place,
                 :end_time, :end_place, :company, :graphic_notes, NOW(), 0)'
    );
    $updateStatement = $connection->prepare(
        'UPDATE grafik_biezacy
         SET Data = :date, nazwa_sluzby = :service_name, godzina_rozpoczecia = :start_time,
             miejsce_rozpoczecia = :start_place, godzina_zakoczenia = :end_time,
             miejsce_zakonczenia = :end_place, firma = :company, uwagi_grafikowe = :graphic_notes,
             gait_ostatnia_aktualizacja = NOW(), gait_nieaktualna = 0
         WHERE id = :id AND id_pracownika = :user_id'
    );

    try {
        $connection->beginTransaction();
        if ($outdatedIds !== []) {
            $outdatedPlaceholders = implode(',', array_fill(0, count($outdatedIds), '?'));
            $outdatedStatement = $connection->prepare(
                "UPDATE grafik_biezacy
                 SET gait_nieaktualna = 1
                 WHERE id IN ({$outdatedPlaceholders}) AND id_pracownika = ?"
            );
            $outdatedStatement->execute([...$outdatedIds, $userId]);
        }
        if ($activeIds !== []) {
            $activePlaceholders = implode(',', array_fill(0, count($activeIds), '?'));
            $activeStatement = $connection->prepare(
                "UPDATE grafik_biezacy
                 SET gait_nieaktualna = 0
                 WHERE id IN ({$activePlaceholders}) AND id_pracownika = ?"
            );
            $activeStatement->execute([...$activeIds, $userId]);
        }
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
                    'graphic_notes' => $service['graphic_notes'] ?? '',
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
                'graphic_notes' => $service['graphic_notes'] ?? '',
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
        'outdated' => count($outdatedIds),
        'announcements_added' => $announcementsAdded,
        'announcements_sync' => $announcementsSyncStatus,
    ];
}
