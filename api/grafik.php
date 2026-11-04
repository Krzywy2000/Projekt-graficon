<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

function servicesOverlap(array $first, array $second): bool
{
    $firstStart = new DateTime("{$first['Data']} {$first['godzina_rozpoczecia']}");
    $firstEnd = new DateTime("{$first['Data']} {$first['godzina_zakoczenia']}");
    $secondStart = new DateTime("{$second['Data']} {$second['godzina_rozpoczecia']}");
    $secondEnd = new DateTime("{$second['Data']} {$second['godzina_zakoczenia']}");

    if ($first['liczba_pojazdow'] !== null) {
        $firstEnd->modify('+1 minute');
    } elseif ($firstEnd <= $firstStart) {
        $firstEnd->modify('+1 day');
    }
    if ($second['liczba_pojazdow'] !== null) {
        $secondEnd->modify('+1 minute');
    } elseif ($secondEnd <= $secondStart) {
        $secondEnd->modify('+1 day');
    }

    return $firstStart < $secondEnd && $secondStart < $firstEnd;
}

try {
    $connection = databaseConnection();

    $statement = $connection->prepare(
        'SELECT id, Data, nazwa_sluzby, godzina_rozpoczecia, poprzednia_godzina_rozpoczecia,
            miejsce_rozpoczecia, godzina_zakoczenia, poprzednia_godzina_zakoczenia,
            miejsce_zakonczenia, firma, numer_taborowy, liczba_pojazdow,
            uwagi_grafikowe, gait_ostatnia_aktualizacja, gait_nieaktualna
         FROM grafik_biezacy
                 WHERE id_pracownika = :user_id
                     AND (
                         CASE
                             WHEN liczba_pojazdow IS NOT NULL
                                 THEN TIMESTAMP(Data, godzina_zakoczenia) + INTERVAL 1 MINUTE
                             WHEN godzina_zakoczenia <= godzina_rozpoczecia
                                 THEN TIMESTAMP(Data, godzina_zakoczenia) + INTERVAL 1 DAY
                             ELSE TIMESTAMP(Data, godzina_zakoczenia)
                         END
                     ) >= NOW()
         ORDER BY Data ASC, godzina_rozpoczecia ASC'
    );
    $statement->execute(['user_id' => $_SESSION['user_id']]);

    $services = $statement->fetchAll();
    $overlapIds = [];
    $gaitLastSync = null;

    foreach ($services as $service) {
        $syncedAt = $service['gait_ostatnia_aktualizacja'] ?? null;
        if ($syncedAt !== null && ($gaitLastSync === null || $syncedAt > $gaitLastSync)) {
            $gaitLastSync = $syncedAt;
        }
    }

    foreach ($services as $index => $service) {
        foreach (array_slice($services, $index + 1) as $otherService) {
            if (servicesOverlap($service, $otherService)) {
                $overlapIds[] = $service['id'];
                $overlapIds[] = $otherService['id'];
            }
        }
    }

    echo json_encode([
        'services' => $services,
        'overlap_ids' => array_values(array_unique($overlapIds)),
        'gait_last_sync' => $gaitLastSync,
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać grafiku.'], JSON_UNESCAPED_UNICODE);
}
