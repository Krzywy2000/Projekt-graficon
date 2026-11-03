<?php

declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

function fetchRemoteText(string $url): ?string
{
    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 20,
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

try {
    $rssUrl = 'https://www.gdansk.pl/subpages/rss/komunikaty_ztm_rss.xml';
    $xml = fetchRemoteText($rssUrl);

    $items = [];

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
                    'date' => $date !== '' ? date('d.m.Y', strtotime($date)) : '-',
                    'title' => $title,
                    'link' => $link,
                ];
            }
        }
    }

    if ($items === []) {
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
                    'date' => trim($match['date']),
                    'title' => trim($match['title']),
                    'link' => trim($match['link']),
                ];
            }
        }
    }

    if ($items === []) {
        $items = [[
            'date' => '-',
            'title' => 'Brak aktualnych komunikatów.',
            'link' => 'https://ztm.gda.pl/komunikaty',
        ]];
    }

    echo json_encode(['items' => $items], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać komunikatów ZTM.'], JSON_UNESCAPED_UNICODE);
}
