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

$connection = databaseConnection();

try {
    $query = $connection->prepare(
        'SELECT id, Data, nazwa_sluzby, godzina_rozpoczecia, miejsce_rozpoczecia,
                godzina_zakoczenia, miejsce_zakonczenia, firma, numer_taborowy,
                liczba_pojazdow, uwagi_grafikowe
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
         ORDER BY Data ASC, godzina_rozpoczecia ASC
         LIMIT 6'
    );
    $query->execute(['user_id' => $_SESSION['user_id']]);
    $upcomingServices = $query->fetchAll();

    $completedTodayQuery = $connection->prepare(
        'SELECT id, Data, nazwa_sluzby, godzina_rozpoczecia, miejsce_rozpoczecia,
                godzina_zakoczenia, miejsce_zakonczenia, firma, numer_taborowy,
                liczba_pojazdow, uwagi_grafikowe
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id
           AND Data = CURDATE()
           AND (
               CASE
                   WHEN liczba_pojazdow IS NOT NULL
                       THEN TIMESTAMP(Data, godzina_zakoczenia) + INTERVAL 1 MINUTE
                   WHEN godzina_zakoczenia <= godzina_rozpoczecia
                       THEN TIMESTAMP(Data, godzina_zakoczenia) + INTERVAL 1 DAY
                   ELSE TIMESTAMP(Data, godzina_zakoczenia)
               END
           ) < NOW()
         ORDER BY Data ASC, godzina_rozpoczecia ASC'
    );
    $completedTodayQuery->execute(['user_id' => $_SESSION['user_id']]);

    $services = array_merge($completedTodayQuery->fetchAll(), $upcomingServices);
    echo json_encode($services, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać służb z bazy danych.'], JSON_UNESCAPED_UNICODE);
}
