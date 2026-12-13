<?php

declare(strict_types=1);

if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    fwrite(STDERR, "PDO SQLite is required for the in-memory scheduler test.\n");
    exit(1);
}

$source = file_get_contents(__DIR__ . '/../bin/send-service-reminders.php');
if ($source === false || !preg_match('/\$query = \$connection->query\(\s*\'([^\']+)\'\s*\)/s', $source, $matches)) {
    throw new RuntimeException('Could not read the scheduler selection query.');
}

$mysqlDateAdd = 'DATE_ADD(NOW(), INTERVAL r.lead_minutes MINUTE)';
$sqliteDateAdd = "datetime(NOW(), '+' || r.lead_minutes || ' minutes')";
$query = str_replace($mysqlDateAdd, $sqliteDateAdd, $matches[1], $replacements);
if ($replacements !== 1) {
    throw new RuntimeException('The scheduler date expression changed.');
}

$db = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$db->sqliteCreateFunction('NOW', static fn (): string => '2026-12-12 10:00:00', 0);
$db->sqliteCreateFunction('TIMESTAMP', static fn (string $date, string $time): string => "$date $time", 2);
$db->exec('CREATE TABLE service_reminder_subscriptions (
    id INTEGER PRIMARY KEY, user_id INTEGER, endpoint TEXT, p256dh TEXT, auth TEXT, lead_minutes INTEGER
)');
$db->exec('CREATE TABLE grafik_biezacy (
    id INTEGER PRIMARY KEY, id_pracownika INTEGER, Data TEXT, nazwa_sluzby TEXT, godzina_rozpoczecia TEXT
)');
$db->exec('CREATE TABLE service_reminder_dispatches (
    subscription_id INTEGER, service_id INTEGER, service_start TEXT, lead_minutes INTEGER, status TEXT
)');
$db->exec("INSERT INTO service_reminder_subscriptions (id, user_id, lead_minutes) VALUES
    (1, 1, 60), (2, 1, 60), (3, 2, 15)");
$db->exec("INSERT INTO grafik_biezacy (id, id_pracownika, Data, godzina_rozpoczecia) VALUES
    (10, 1, '2026-12-12', '10:30:00'),
    (11, 1, '2026-12-12', '11:00:00'),
    (12, 1, '2026-12-12', '11:00:01'),
    (13, 1, '2026-12-12', '10:00:00'),
    (14, 1, '2026-12-12', '09:59:59'),
    (15, 2, '2026-12-12', '10:55:00'),
    (16, 2, '2026-12-12', '10:10:00')");
$db->exec("INSERT INTO service_reminder_dispatches VALUES
    (1, 10, '2026-12-12 10:30:00', 30, 'sent'),
    (2, 11, '2026-12-12 11:00:00', 60, 'pending'),
    (3, 16, '2026-12-12 10:11:00', 15, 'sent')");

$selected = static function () use ($db, $query): array {
    $keys = [];
    foreach ($db->query($query)->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $keys[] = $row['subscription_id'] . ':' . $row['service_id'];
    }
    sort($keys);
    return $keys;
};

$actual = $selected();
$expected = ['1:11', '2:10', '3:16'];
if ($actual !== $expected) {
    throw new RuntimeException('Unexpected reminders selected: ' . implode(', ', $actual));
}

$db->exec('DELETE FROM service_reminder_dispatches WHERE subscription_id = 2 AND service_id = 11');
$actual = $selected();
$expected[] = '2:11';
sort($expected);
if ($actual !== $expected) {
    throw new RuntimeException('A failed attempt was not selected for retry.');
}

echo "Scheduler selection tests passed (SQLite in memory).\n";
