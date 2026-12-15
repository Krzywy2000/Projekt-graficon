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

    $query = $connection->prepare(
        'SELECT
            COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(godzina_zakoczenia, godzina_rozpoczecia))
                + IF(godzina_zakoczenia < godzina_rozpoczecia, 86400, 0)), 0) AS total_seconds,
            COUNT(DISTINCT Data) AS working_days,
            DAY(LAST_DAY(CURDATE())) - COUNT(DISTINCT CASE
                WHEN YEAR(Data) = YEAR(CURDATE()) AND MONTH(Data) = MONTH(CURDATE()) THEN Data
            END) AS days_off,
            MIN(godzina_rozpoczecia) AS earliest_start,
            MAX(godzina_zakoczenia) AS latest_end
            FROM grafik_biezacy
            WHERE id_pracownika = :user_id'
    );
        $query->execute(['user_id' => $_SESSION['user_id']]);

    $statistics = $query->fetch();
    $totalSeconds = (int) $statistics['total_seconds'];
    $weekdays = [
        1 => 'poniedziałek',
        2 => 'wtorek',
        3 => 'środa',
        4 => 'czwartek',
        5 => 'piątek',
        6 => 'sobota',
        7 => 'niedziela',
    ];

    $requestedMonth = (string) ($_GET['month'] ?? date('Y-m'));
    if (!preg_match('/^\d{4}-\d{2}$/', $requestedMonth)) {
        throw new InvalidArgumentException('Nieprawidłowy miesiąc.');
    }
    $monthStart = DateTimeImmutable::createFromFormat('!Y-m-d', "{$requestedMonth}-01");
    if (!$monthStart || $monthStart->format('Y-m') !== $requestedMonth) {
        throw new InvalidArgumentException('Nieprawidłowy miesiąc.');
    }
    $monthEnd = $monthStart->modify('+1 month');

    $monthlyQuery = $connection->prepare(
        'SELECT
            COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(godzina_zakoczenia, godzina_rozpoczecia))
                + IF(godzina_zakoczenia < godzina_rozpoczecia, 86400, 0)), 0) AS total_seconds,
            COUNT(DISTINCT Data) AS working_days,
            MIN(godzina_rozpoczecia) AS earliest_start,
            MAX(godzina_zakoczenia) AS latest_end
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND Data >= :month_start AND Data < :month_end'
    );
    $monthlyQuery->execute([
        'user_id' => $_SESSION['user_id'],
        'month_start' => $monthStart->format('Y-m-d'),
        'month_end' => $monthEnd->format('Y-m-d'),
    ]);
    $monthlyStatistics = $monthlyQuery->fetch();
    $monthlySeconds = (int) $monthlyStatistics['total_seconds'];

    $monthlyDatesQuery = $connection->prepare(
        'SELECT DISTINCT Data FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND Data >= :month_start AND Data < :month_end'
    );
    $monthlyDatesQuery->execute([
        'user_id' => $_SESSION['user_id'],
        'month_start' => $monthStart->format('Y-m-d'),
        'month_end' => $monthEnd->format('Y-m-d'),
    ]);
    $monthlyWorkingDates = array_flip($monthlyDatesQuery->fetchAll(PDO::FETCH_COLUMN));
    $monthlyDayOff = null;
    $daysInMonth = (int) $monthStart->format('t');
    for ($day = 1; $day <= $daysInMonth; $day++) {
        $date = $monthStart->setDate((int) $monthStart->format('Y'), (int) $monthStart->format('m'), $day)->format('Y-m-d');
        if (!isset($monthlyWorkingDates[$date])) {
            $dayOff = DateTimeImmutable::createFromFormat('Y-m-d', $date);
            $monthlyDayOff = $dayOff->format('d.m.Y') . ' (' . $weekdays[(int) $dayOff->format('N')] . ')';
            break;
        }
    }

    $vehicleServicesQuery = $connection->prepare(
        'SELECT Data, numer_taborowy, uwagi,
            COALESCE(NULLIF(TRIM(firma), \'\'), \'Nieznana firma\') AS company
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id'
    );
    $vehicleServicesQuery->execute(['user_id' => $_SESSION['user_id']]);
    $vehicleCounts = [];
    $monthlyVehicleCounts = [];
    foreach ($vehicleServicesQuery->fetchAll(PDO::FETCH_ASSOC) as $vehicleService) {
        $serviceVehicles = [];
        $fleetNumber = trim((string) ($vehicleService['numer_taborowy'] ?? ''));
        if ($fleetNumber !== '') {
            $serviceVehicles['vehicle:' . $fleetNumber] = true;
        }
        preg_match_all('/#\s*(\d+)/u', (string) ($vehicleService['uwagi'] ?? ''), $matches);
        foreach ($matches[1] as $taggedVehicle) {
            $taggedVehicle = trim($taggedVehicle);
            if ($taggedVehicle !== '') {
                $serviceVehicles['vehicle:' . $taggedVehicle] = true;
            }
        }

        foreach (array_keys($serviceVehicles) as $vehicle) {
            $company = (string) $vehicleService['company'];
            $vehicleCompanyKey = $vehicle . "\0" . $company;
            $vehicleCounts[$vehicleCompanyKey] = ($vehicleCounts[$vehicleCompanyKey] ?? 0) + 1;
            if ($vehicleService['Data'] >= $monthStart->format('Y-m-d')
                && $vehicleService['Data'] < $monthEnd->format('Y-m-d')) {
                $monthlyVehicleCounts[$vehicleCompanyKey] = ($monthlyVehicleCounts[$vehicleCompanyKey] ?? 0) + 1;
            }
        }
    }
    $sortVehicleCounts = static function (array $counts): array {
        uksort($counts, static function (string $first, string $second) use ($counts): int {
            $countComparison = $counts[$second] <=> $counts[$first];
            return $countComparison !== 0
                ? $countComparison
                : strcmp((string) $first, (string) $second);
        });

        return array_map(static function (string $vehicleCompany) use ($counts): array {
            [$vehicle, $company] = explode("\0", $vehicleCompany, 2);
            return [
                'vehicle' => substr($vehicle, strlen('vehicle:')),
                'company' => $company,
                'service_count' => $counts[$vehicleCompany],
            ];
        }, array_keys($counts));
    };
    $vehicleStatistics = $sortVehicleCounts($vehicleCounts);
    $monthlyVehicleStatistics = $sortVehicleCounts($monthlyVehicleCounts);
    $monthlyVehicle = $monthlyVehicleStatistics[0]['vehicle'] ?? '-';

    $monthlyCompanyQuery = $connection->prepare(
        'SELECT COALESCE(NULLIF(TRIM(firma), \'\'), \'Nieznana firma\') AS firma,
            COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(godzina_zakoczenia, godzina_rozpoczecia))
                + IF(godzina_zakoczenia < godzina_rozpoczecia, 86400, 0)), 0) AS total_seconds,
            COALESCE(SUM(liczba_pojazdow), 0) AS vehicle_count
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND Data >= :month_start AND Data < :month_end
         GROUP BY firma
         ORDER BY total_seconds DESC, firma ASC'
    );
    $monthlyCompanyQuery->execute([
        'user_id' => $_SESSION['user_id'],
        'month_start' => $monthStart->format('Y-m-d'),
        'month_end' => $monthEnd->format('Y-m-d'),
    ]);
    $monthlyCompanyHours = $monthlyCompanyQuery->fetchAll(PDO::FETCH_ASSOC);

    $companyQuery = $connection->prepare(
        'SELECT COALESCE(NULLIF(TRIM(firma), \'\'), \'Nieznana firma\') AS firma,
            COALESCE(SUM(TIME_TO_SEC(TIMEDIFF(godzina_zakoczenia, godzina_rozpoczecia))
                + IF(godzina_zakoczenia < godzina_rozpoczecia, 86400, 0)), 0) AS total_seconds,
            COALESCE(SUM(liczba_pojazdow), 0) AS vehicle_count
         FROM grafik_biezacy
         WHERE id_pracownika = :user_id
         GROUP BY firma
         ORDER BY total_seconds DESC, firma ASC'
    );
    $companyQuery->execute(['user_id' => $_SESSION['user_id']]);
    $companyHours = $companyQuery->fetchAll(PDO::FETCH_ASSOC);

    $companyRatesQuery = $connection->prepare(
        'SELECT company, employment_pay_rate FROM user_employments WHERE user_id = :user_id'
    );
    $companyRatesQuery->execute(['user_id' => $_SESSION['user_id']]);
    $companyRates = [];
    $normalizeCompany = static function (string $company): string {
        $company = trim($company);
        if (function_exists('mb_strtolower')) {
            return mb_strtolower($company, 'UTF-8');
        }
        return strtr(strtolower($company), ['Ó' => 'ó']);
    };
    foreach ($companyRatesQuery->fetchAll(PDO::FETCH_ASSOC) as $companyRate) {
        $companyKey = $normalizeCompany($companyRate['company']);
        $companyRates[$companyKey] = $companyRate['employment_pay_rate'] === null
            ? null
            : (float) $companyRate['employment_pay_rate'];
    }

    $formatCompanyHours = static function (array $rows) use ($companyRates, $normalizeCompany): array {
        return array_map(static function (array $row) use ($companyRates, $normalizeCompany): array {
            $company = $row['firma'];
            $companyKey = $normalizeCompany($company);
            $rate = $companyRates[$companyKey] ?? null;
            $isWrobel = $companyKey === 'wróbel';
            $quantity = $isWrobel
                ? (int) $row['vehicle_count']
                : (int) $row['total_seconds'] / 3600;

            return [
                'company' => $company,
                'seconds' => (int) $row['total_seconds'],
                'vehicle_count' => (int) $row['vehicle_count'],
                'rate' => $rate,
                'rate_unit' => $isWrobel ? 'wóz' : 'godz.',
                'amount' => $rate === null ? null : round($quantity * $rate, 2),
            ];
        }, $rows);
    };

    $today = new DateTimeImmutable('today', new DateTimeZone('Europe/Warsaw'));
    $todayValue = $today->format('Y-m-d');
    $workingDatesQuery = $connection->prepare(
        'SELECT DISTINCT Data FROM grafik_biezacy
         WHERE id_pracownika = :user_id AND Data >= :today'
    );
    $workingDatesQuery->execute([
        'user_id' => $_SESSION['user_id'],
        'today' => $todayValue,
    ]);
    $workingDates = array_flip($workingDatesQuery->fetchAll(PDO::FETCH_COLUMN));
    $nearestDayOff = null;
    $dateToCheck = $today;
    for ($day = 0; $day < 365; $day++) {
        $date = $dateToCheck->modify("+{$day} days")->format('Y-m-d');
        if (!isset($workingDates[$date])) {
            $dayOff = DateTimeImmutable::createFromFormat('Y-m-d', $date);
            $nearestDayOff = $dayOff->format('d.m.Y') . ' (' . $weekdays[(int) $dayOff->format('N')] . ')';
            break;
        }
    }

    $mostDrivenVehicle = $vehicleStatistics[0]['vehicle'] ?? '-';

    echo json_encode([
        'total_hours' => intdiv($totalSeconds, 3600) . ' godzin ' . intdiv($totalSeconds % 3600, 60) . ' minut',
        'working_days' => $statistics['working_days'] . ' dni',
        'days_off' => $statistics['days_off'] . ' dni',
        'earliest_start' => $statistics['earliest_start'] ? substr($statistics['earliest_start'], 0, 5) : '-',
        'latest_end' => $statistics['latest_end'] ? substr($statistics['latest_end'], 0, 5) : '-',
        'nearest_day_off' => $nearestDayOff ?? '-',
        'most_driven_vehicle' => $mostDrivenVehicle,
        'vehicle_statistics' => $vehicleStatistics,
        'company_hours' => $formatCompanyHours($companyHours),
        'monthly' => [
            'total_hours' => intdiv($monthlySeconds, 3600) . ' godzin ' . intdiv($monthlySeconds % 3600, 60) . ' minut',
            'total_seconds' => $monthlySeconds,
            'working_days' => $monthlyStatistics['working_days'] . ' dni',
            'working_days_count' => (int) $monthlyStatistics['working_days'],
            'days_off' => ($daysInMonth - (int) $monthlyStatistics['working_days']) . ' dni',
            'days_off_count' => $daysInMonth - (int) $monthlyStatistics['working_days'],
            'earliest_start' => $monthlyStatistics['earliest_start'] ? substr($monthlyStatistics['earliest_start'], 0, 5) : '-',
            'latest_end' => $monthlyStatistics['latest_end'] ? substr($monthlyStatistics['latest_end'], 0, 5) : '-',
            'nearest_day_off' => $nearestDayOff ?? '-',
            'most_driven_vehicle' => $monthlyVehicle,
            'company_hours' => $formatCompanyHours($monthlyCompanyHours),
            'vehicle_statistics' => $monthlyVehicleStatistics,
        ],
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(['message' => 'Nie udało się pobrać statystyk z bazy danych.'], JSON_UNESCAPED_UNICODE);
}
