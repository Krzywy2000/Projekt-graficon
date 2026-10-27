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

    $statement = $connection->prepare(
        'SELECT g.Data, g.nazwa_sluzby, g.godzina_rozpoczecia, g.miejsce_rozpoczecia,
            g.godzina_zakoczenia, g.miejsce_zakonczenia, g.firma,
            u.imie, u.nazwisko,
            CASE
                WHEN g.Data = CURDATE()
                 AND ((g.godzina_rozpoczecia <= CURTIME()
                   AND g.godzina_zakoczenia >= CURTIME())
                  OR (g.godzina_zakoczenia < g.godzina_rozpoczecia
                      AND (g.godzina_rozpoczecia <= CURTIME()
                       OR g.godzina_zakoczenia >= CURTIME())))
                THEN 1
                ELSE 0
            END AS is_active
         FROM grafik_biezacy AS g
         INNER JOIN users AS u ON u.id = g.id_pracownika
         WHERE u.share = :share
           AND u.id <> :current_user_id
           AND (g.Data > CURDATE()
                                OR (g.Data = CURDATE()
                                        AND (g.godzina_zakoczenia >= CURTIME()
                                                 OR (g.godzina_zakoczenia < g.godzina_rozpoczecia
                                                         AND g.godzina_rozpoczecia <= CURTIME()))))
         ORDER BY g.Data ASC, g.godzina_rozpoczecia ASC
         LIMIT 1'
    );
    $statement->execute([
        'share' => 'yes',
        'current_user_id' => $_SESSION['user_id'],
    ]);

    echo json_encode($statement->fetch() ?: null, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać udostępnionej służby.'], JSON_UNESCAPED_UNICODE);
}
