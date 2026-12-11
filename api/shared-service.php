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

try {
    $connection = databaseConnection();

    $allUsers = ($_GET['all_users'] ?? '') === '1';
    $nearestPerUser = $allUsers
        ? 'AND g.id = (
               SELECT candidate.id
               FROM grafik_biezacy AS candidate
               WHERE candidate.id_pracownika = u.id
                 AND (
                     CASE
                         WHEN candidate.liczba_pojazdow IS NOT NULL
                             THEN TIMESTAMP(candidate.Data, candidate.godzina_zakoczenia) + INTERVAL 1 MINUTE
                         WHEN candidate.godzina_zakoczenia <= candidate.godzina_rozpoczecia
                             THEN TIMESTAMP(candidate.Data, candidate.godzina_zakoczenia) + INTERVAL 1 DAY
                         ELSE TIMESTAMP(candidate.Data, candidate.godzina_zakoczenia)
                     END
                 ) >= NOW()
               ORDER BY candidate.Data ASC, candidate.godzina_rozpoczecia ASC, candidate.id ASC
               LIMIT 1
           )'
        : '';
    $limit = $allUsers ? '' : 'LIMIT 1';

    $statement = $connection->prepare(
        'SELECT g.Data, g.nazwa_sluzby, g.godzina_rozpoczecia, g.miejsce_rozpoczecia,
            g.godzina_zakoczenia, g.miejsce_zakonczenia, g.firma, g.liczba_pojazdow,
            u.imie, u.nazwisko,
            CASE
                WHEN TIMESTAMP(g.Data, g.godzina_rozpoczecia) <= NOW()
                 AND (
                     CASE
                         WHEN g.liczba_pojazdow IS NOT NULL
                             THEN TIMESTAMP(g.Data, g.godzina_zakoczenia) + INTERVAL 1 MINUTE
                         WHEN g.godzina_zakoczenia <= g.godzina_rozpoczecia
                             THEN TIMESTAMP(g.Data, g.godzina_zakoczenia) + INTERVAL 1 DAY
                         ELSE TIMESTAMP(g.Data, g.godzina_zakoczenia)
                     END
                 ) >= NOW()
                THEN 1
                ELSE 0
            END AS is_active
         FROM grafik_biezacy AS g
         INNER JOIN users AS u ON u.id = g.id_pracownika
         WHERE u.share = :share
           AND u.id <> :current_user_id
           AND (
               CASE
                   WHEN g.liczba_pojazdow IS NOT NULL
                       THEN TIMESTAMP(g.Data, g.godzina_zakoczenia) + INTERVAL 1 MINUTE
                   WHEN g.godzina_zakoczenia <= g.godzina_rozpoczecia
                       THEN TIMESTAMP(g.Data, g.godzina_zakoczenia) + INTERVAL 1 DAY
                   ELSE TIMESTAMP(g.Data, g.godzina_zakoczenia)
               END
           ) >= NOW()
         ' . $nearestPerUser . '
         ORDER BY g.Data ASC, g.godzina_rozpoczecia ASC, g.id ASC
         ' . $limit
    );
    $statement->execute([
        'share' => 'yes',
        'current_user_id' => $_SESSION['user_id'],
    ]);

    $result = $allUsers ? $statement->fetchAll() : ($statement->fetch() ?: null);
    echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać udostępnionej służby.'], JSON_UNESCAPED_UNICODE);
}
