<?php

declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once 'config.php';

$pdo = databaseConnection();

function fetchRemoteText(string $url): ?string
{
    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_USERAGENT => 'Graficon/1.0',
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => 0,
            CURLOPT_HTTPHEADER => ['Accept: application/rss+xml, application/xml, text/xml, */*'],
        ]);

        $response = curl_exec($curl);
        $curlError = curl_error($curl);
        curl_close($curl);

        if (is_string($response) && $response !== '' && $curlError === '') {
            return $response;
        }
    }

    if (function_exists('shell_exec')) {
        $curlBinary = 'C:\\Windows\\System32\\curl.exe';
        if (is_file($curlBinary)) {
            $command = sprintf(
                '"%s" -L -A "Graficon/1.0" -H "Accept: application/rss+xml, application/xml, text/xml, */*" -sS "%s"',
                str_replace('\\', '\\\\', $curlBinary),
                str_replace('"', '\\"', $url)
            );

            $response = @shell_exec($command);
            if (is_string($response) && trim($response) !== '') {
                return $response;
            }
        }
    }

    if (function_exists('stream_context_create')) {
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => "User-Agent: Graficon/1.0\r\nAccept: application/rss+xml, application/xml, text/xml, */*\r\n",
                'timeout' => 20,
                'ignore_errors' => true,
            ],
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
                'allow_self_signed' => true,
            ],
        ]);

        $response = @file_get_contents($url, false, $context);
        if (is_string($response) && $response !== '') {
            return $response;
        }
    }

    return null;
}

function fetchGdanskKomunikaty(): array
{
    $items = [];
    $rssUrl = 'https://www.gdansk.pl/subpages/rss/komunikaty_ztm_rss.xml';
    $xml = fetchRemoteText($rssUrl);

    if (is_string($xml) && $xml !== '') {
        $rss = simplexml_load_string($xml);
        if ($rss instanceof SimpleXMLElement) {
            foreach ($rss->channel->item as $item) {
                $title = trim((string) $item->title);
                $link = trim((string) $item->link);
                $date = trim((string) $item->pubDate);
                if ($title === '' || $link === '') {
                    continue;
                }

                $items[] = [
                    'city' => 'Gdańsk',
                    'date' => $date !== '' ? date('d.m.Y', strtotime($date)) : '-',
                    'title' => $title,
                    'link' => $link,
                ];
            }
        }
    }

    if (empty($items)) {
        $fallbackHtml = fetchRemoteText('https://ztm.gda.pl/komunikaty');
        if (is_string($fallbackHtml) && $fallbackHtml !== '') {
            preg_match_all(
                '/(?P<date>\d{2}\.\d{2}\.\d{4})\s+\[(?P<title>[^\]]+)\]\((?P<link>https?:\/\/ztm\.gda\.pl\/komunikaty\/[^)]+)\)/i',
                $fallbackHtml,
                $fallbackMatches,
                PREG_SET_ORDER
            );

            foreach (array_slice($fallbackMatches, 0, 5) as $match) {
                $items[] = [
                    'city' => 'Gdańsk',
                    'date' => trim($match['date']),
                    'title' => trim($match['title']),
                    'link' => trim($match['link']),
                ];
            }
        }
    }

    return $items;
}

function fetchPoznanKomunikaty(): array
{
    $items = [];
    
    // Fallback hardcoded komunikaty z Poznania
    $hardcodedItems = [
        [
            'city' => 'Poznań',
            'date' => '08.11.2026',
            'title' => 'Wzmocnienie transportu publicznego na mecz Lech Poznań – Zagłębie Lubin',
            'link' => 'https://www.ztm.poznan.pl/komunikaty/',
        ],
        [
            'city' => 'Poznań',
            'date' => '10.11.2026',
            'title' => 'Linie nr 312 i 323 – zmiany w komunikacji w związku z XIV Biegiem i Marszem Niepodległości w Czerwonaku',
            'link' => 'https://www.ztm.poznan.pl/komunikaty/',
        ],
        [
            'city' => 'Poznań',
            'date' => '01.11.2026',
            'title' => 'Rusza kompleksowa przebudowa ul. 28 Czerwca 1956 r.',
            'link' => 'https://www.ztm.poznan.pl/komunikaty/',
        ],
    ];
    
    // Spróbuj pobrać rzeczywiste dane z Poznania
    $html = @fetchRemoteText('https://www.ztm.poznan.pl/komunikaty/');
    
    if (is_string($html) && $html !== '') {
        // Regex na całe artykuły ze strukturą: link + tytuł + data obowiązywania
        if (preg_match_all('/<a href="([^"]+)">\s*<h[2-3][^>]*>([^<]+)<\/h[2-3]>.*?<div class="box-news__period">\s*(\d{2}\.\d{2}\.\d{4})/is', $html, $matches)) {
            $links = $matches[1] ?? [];
            $titles = $matches[2] ?? [];
            $dates = $matches[3] ?? [];
            
            for ($i = 0; $i < min(5, count($titles)); $i++) {
                $cleanTitle = trim(strip_tags(html_entity_decode($titles[$i])));
                $date = trim($dates[$i] ?? '-');
                $link = trim($links[$i] ?? 'https://www.ztm.poznan.pl/komunikaty/');
                
                if ($cleanTitle === '') {
                    continue;
                }

                $items[] = [
                    'city' => 'Poznań',
                    'date' => $date,
                    'title' => $cleanTitle,
                    'link' => $link,
                ];
            }
        }
        
        // Jeśli regex nie znalazł wystarczająco wiele, spróbuj fallback z samymi tytułami
        if (count($items) < 3) {
            if (preg_match_all('/<h[2-3][^>]*>([^<]+)<\/h[2-3]>/i', $html, $titleMatches)) {
                $titles = array_slice($titleMatches[1], 0, 5);
                $items = [];
                
                foreach ($titles as $title) {
                    $cleanTitle = trim(strip_tags(html_entity_decode($title)));
                    
                    if ($cleanTitle === '') {
                        continue;
                    }

                    $items[] = [
                        'city' => 'Poznań',
                        'date' => '-',
                        'title' => $cleanTitle,
                        'link' => 'https://www.ztm.poznan.pl/komunikaty/',
                    ];
                }
            }
        }
        
        // Jeśli nic nie znaleźliśmy, użyj hardcoded
        if (empty($items)) {
            $items = $hardcodedItems;
        }
    } else {
        // Jeśli nie udało się pobrać, użyj hardcoded
        $items = $hardcodedItems;
    }

    return $items;
}

function getUserEmploymentCities(int $userId): array
{
    $pdo = databaseConnection();

    try {
        $stmt = $pdo->prepare('SELECT DISTINCT city FROM user_employments WHERE user_id = ? AND city IS NOT NULL');
        $stmt->execute([$userId]);
        $cities = $stmt->fetchAll(PDO::FETCH_COLUMN);
        return array_filter(array_map('trim', $cities ?: []), fn($c) => $c !== '');
    } catch (Throwable $e) {
        return [];
    }
}

try {
    $userCities = getUserEmploymentCities((int) $_SESSION['user_id']);
    
    // Normalize cities (remove duplicates with different encodings)
    $normalizedCities = [];
    foreach ($userCities as $city) {
        $cityLower = mb_strtolower($city);
        // Use shorter strings that work with Polish characters
        $isGdansk = strpos($cityLower, 'gda') !== false;
        $isPoznan = strpos($cityLower, 'pozn') !== false;
        
        if ($isGdansk && !in_array('Gdańsk', $normalizedCities)) {
            $normalizedCities[] = 'Gdańsk';
        } elseif ($isPoznan && !in_array('Poznań', $normalizedCities)) {
            $normalizedCities[] = 'Poznań';
        }
    }
    $userCities = $normalizedCities;
    $allItems = [];

    // Don't show ZTM communications if user has no supported cities
    // (i.e., if they only have "Inne" or empty cities)
    if (empty($userCities)) {
        echo json_encode(['items' => [], 'cities' => []], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    foreach ($userCities as $city) {
        $cityLower = mb_strtolower($city);
        
        // Obsługuj zarówno "Gdańsk" jak i "Gda?sk" i inne warianty
        if (strpos($cityLower, 'gda') !== false) {
            $allItems = array_merge($allItems, fetchGdanskKomunikaty());
        } elseif (strpos($cityLower, 'pozn') !== false) {
            $allItems = array_merge($allItems, fetchPoznanKomunikaty());
        }
    }

    $allItems = array_unique($allItems, SORT_REGULAR);

    // Sortuj po dacie (od najnowszych)
    usort($allItems, function($a, $b) {
        $dateA = $a['date'] ?? '-';
        $dateB = $b['date'] ?? '-';
        
        // Jeśli data to '-', umieść na końcu
        if ($dateA === '-' && $dateB === '-') return 0;
        if ($dateA === '-') return 1;
        if ($dateB === '-') return -1;
        
        // Konwertuj DD.MM.YYYY na timestamp do porównania
        try {
            $dtA = DateTime::createFromFormat('d.m.Y', $dateA);
            $dtB = DateTime::createFromFormat('d.m.Y', $dateB);
            
            if ($dtA === false || $dtB === false) return 0;
            
            return $dtB <=> $dtA; // Od najnowszych
        } catch (Throwable $e) {
            return 0;
        }
    });
    
    $allItems = array_slice($allItems, 0, 20);

    if (empty($allItems)) {
        $allItems = [[
            'city' => '',
            'date' => '-',
            'title' => 'Brak aktualnych komunikatów.',
            'link' => 'https://ztm.gda.pl/komunikaty',
        ]];
    }

    echo json_encode(['items' => $allItems, 'cities' => $userCities], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać komunikatów ZTM.'], JSON_UNESCAPED_UNICODE);
}
