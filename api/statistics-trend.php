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

$requestedMonth = (string) ($_GET['month'] ?? date('Y-m'));
if (!preg_match('/^\d{4}-\d{2}$/', $requestedMonth)) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowy miesiąc.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$monthStart = DateTimeImmutable::createFromFormat('!Y-m-d', "{$requestedMonth}-01");
if (!$monthStart || $monthStart->format('Y-m') !== $requestedMonth) {
    http_response_code(400);
    echo json_encode(['message' => 'Nieprawidłowy miesiąc.'], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $trendStart = $monthStart->modify('-5 months');
    $trendEnd = $monthStart->modify('+1 month');
    $connection = databaseConnection();

    $trendQuery = $connection->prepare(
        'SELECT
            DATE_FORMAT(Data, \'%Y-%m\') AS month,
            COALESCE(NULLIF(TRIM(firma), \'\'), \'Nieznana firma\') AS company,
            COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(godzina_zakoczenia, godzina_rozpoczecia))
                + IF(godzina_zakoczenia < godzina_rozpoczecia, 86400, 0)), 0) AS total_seconds,
            COALESCE(SUM(liczba_pojazdow), 0) AS vehicle_count
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND Data >= :trend_start AND Data < :trend_end
         GROUP BY DATE_FORMAT(Data, \'%Y-%m\'), COALESCE(NULLIF(TRIM(firma), \'\'), \'Nieznana firma\')
         ORDER BY month ASC, company ASC'
    );
    $trendQuery->execute([
        'user_id' => $_SESSION['user_id'],
        'trend_start' => $trendStart->format('Y-m-d'),
        'trend_end' => $trendEnd->format('Y-m-d'),
    ]);
    $trendRows = $trendQuery->fetchAll(PDO::FETCH_ASSOC);

    $ratesQuery = $connection->prepare(
        'SELECT company, employment_pay_rate FROM user_employments WHERE user_id = :user_id'
    );
    $ratesQuery->execute(['user_id' => $_SESSION['user_id']]);

    $normalizeCompany = static function (string $company): string {
        $company = trim($company);
        if (function_exists('mb_strtolower')) {
            return mb_strtolower($company, 'UTF-8');
        }
        return strtr(strtolower($company), ['Ó' => 'ó']);
    };

    $companyRates = [];
    foreach ($ratesQuery->fetchAll(PDO::FETCH_ASSOC) as $companyRate) {
        $companyRates[$normalizeCompany((string) $companyRate['company'])] = $companyRate['employment_pay_rate'] === null
            ? null
            : (float) $companyRate['employment_pay_rate'];
    }

    $months = [];
    for ($index = 0; $index < 6; $index++) {
        $month = $trendStart->modify("+{$index} months")->format('Y-m');
        $months[$month] = [
            'month' => $month,
            'total_seconds' => 0,
            'has_rated_company' => false,
            'rated_amount' => 0.0,
            'hourly_rated_seconds' => 0,
            'hourly_rated_amount' => 0.0,
        ];
    }

    foreach ($trendRows as $row) {
        $month = $row['month'];
        if (!isset($months[$month])) {
            continue;
        }

        $totalSeconds = (int) $row['total_seconds'];
        $vehicleCount = (int) $row['vehicle_count'];
        $months[$month]['total_seconds'] += $totalSeconds;

        $companyKey = $normalizeCompany((string) $row['company']);
        $rate = $companyRates[$companyKey] ?? null;
        if ($rate === null) {
            continue;
        }

        $quantity = $companyKey === 'wróbel'
            ? $vehicleCount
            : $totalSeconds / 3600;
        $months[$month]['has_rated_company'] = true;
        $months[$month]['rated_amount'] += round($quantity * $rate, 2);
        if ($companyKey !== 'wróbel') {
            $months[$month]['hourly_rated_seconds'] += $totalSeconds;
            $months[$month]['hourly_rated_amount'] += round($quantity * $rate, 2);
        }
    }

    $trend = array_values(array_map(
        static fn (array $month): array => [
            'month' => $month['month'],
            'total_seconds' => $month['total_seconds'],
            'estimated_amount' => $month['has_rated_company'] ? round($month['rated_amount'], 2) : null,
            'hourly_rate' => $month['hourly_rated_seconds'] > 0
                ? round($month['hourly_rated_amount'] / ($month['hourly_rated_seconds'] / 3600), 2)
                : null,
        ],
        $months
    ));

    echo json_encode(['months' => $trend], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać trendu statystyk.'], JSON_UNESCAPED_UNICODE);
}
