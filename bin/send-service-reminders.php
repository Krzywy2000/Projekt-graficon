<?php

declare(strict_types=1);

use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$autoloadPath = __DIR__ . '/../vendor/autoload.php';
if (!is_file($autoloadPath)) {
    fwrite(STDERR, "Web Push dependency is missing. Run Composer install first.\n");
    exit(1);
}

require_once $autoloadPath;
require_once __DIR__ . '/../api/config.php';

$publicKey = getenv('GRAFICON_VAPID_PUBLIC_KEY');
$privateKey = getenv('GRAFICON_VAPID_PRIVATE_KEY');
$subject = getenv('GRAFICON_VAPID_SUBJECT');
if (!is_string($publicKey)
    || preg_match('/\A[A-Za-z0-9_-]{80,100}\z/', $publicKey) !== 1
    || !is_string($privateKey)
    || preg_match('/\A[A-Za-z0-9_-]{40,60}\z/', $privateKey) !== 1
    || !is_string($subject)
    || !preg_match('/\A(?:mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)\z/', $subject)) {
    fwrite(STDERR, "Web Push VAPID settings are missing or invalid.\n");
    exit(1);
}

try {
    $connection = databaseConnection();
    $connection->exec(
        "DELETE FROM service_reminder_dispatches
         WHERE status = 'pending' AND created_at < DATE_SUB(NOW(), INTERVAL 5 MINUTE)"
    );
    $connection->exec(
        'DELETE FROM service_reminder_dispatches
         WHERE service_start < DATE_SUB(NOW(), INTERVAL 30 DAY)'
    );

    $query = $connection->query(
        'SELECT r.id AS subscription_id, r.endpoint, r.p256dh, r.auth, r.lead_minutes,
                s.id AS service_id, s.Data AS service_date, s.nazwa_sluzby,
                s.godzina_rozpoczecia, TIMESTAMP(s.Data, s.godzina_rozpoczecia) AS service_start
         FROM service_reminder_subscriptions AS r
         INNER JOIN grafik_biezacy AS s ON s.id_pracownika = r.user_id
         WHERE TIMESTAMP(s.Data, s.godzina_rozpoczecia) > NOW()
           AND TIMESTAMP(s.Data, s.godzina_rozpoczecia)
               <= DATE_ADD(NOW(), INTERVAL r.lead_minutes MINUTE)
           AND NOT EXISTS (
               SELECT 1
               FROM service_reminder_dispatches AS d
               WHERE d.subscription_id = r.id
                 AND d.service_id = s.id
                 AND d.service_start = TIMESTAMP(s.Data, s.godzina_rozpoczecia)
           )'
    );

    $webPush = new WebPush(
        [
            'VAPID' => [
                'subject' => $subject,
                'publicKey' => $publicKey,
                'privateKey' => $privateKey,
            ],
        ],
        ['TTL' => 3600, 'urgency' => 'normal']
    );
    $webPush->setReuseVAPIDHeaders(true);

    $claimQuery = $connection->prepare(
        'INSERT IGNORE INTO service_reminder_dispatches
            (subscription_id, service_id, service_start, lead_minutes, status)
         VALUES
            (:subscription_id, :service_id, :service_start, :lead_minutes, \'pending\')'
    );
    $sentCount = 0;
    $failedCount = 0;

    foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $claimQuery->execute([
            'subscription_id' => $row['subscription_id'],
            'service_id' => $row['service_id'],
            'service_start' => $row['service_start'],
            'lead_minutes' => $row['lead_minutes'],
        ]);
        if ($claimQuery->rowCount() !== 1) {
            continue;
        }
        $dispatchId = (int) $connection->lastInsertId();

        try {
            $subscription = Subscription::create([
                'endpoint' => $row['endpoint'],
                'keys' => [
                    'p256dh' => $row['p256dh'],
                    'auth' => $row['auth'],
                ],
                'contentEncoding' => 'aes128gcm',
            ]);
            $serviceName = trim((string) $row['nazwa_sluzby']);
            $serviceName = $serviceName === '' ? 'zaplanowana służba' : mb_substr($serviceName, 0, 100);
            $serviceDate = (string) $row['service_date'];
            $startTime = substr((string) $row['godzina_rozpoczecia'], 0, 5);
            $payload = json_encode([
                'title' => 'Zbliża się Twoja służba',
                'body' => sprintf('%s rozpoczyna się o %s.', $serviceName, $startTime),
                'serviceStart' => str_replace(' ', 'T', (string) $row['service_start']),
                'url' => 'pages/grafik.html?date=' . rawurlencode(substr($serviceDate, 0, 10)),
                'tag' => 'service-' . $row['service_id'] . '-' . str_replace([' ', ':'], '-', (string) $row['service_start']),
            ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            $report = $webPush->sendOneNotification($subscription, $payload, [
                'TTL' => max(60, (int) $row['lead_minutes'] * 60),
                'urgency' => 'normal',
            ]);
            if ($report->isSuccess()) {
                $markSent = $connection->prepare(
                    'UPDATE service_reminder_dispatches
                     SET status = \'sent\', sent_at = NOW()
                     WHERE id = :id'
                );
                $markSent->execute(['id' => $dispatchId]);
                $sentCount++;
                continue;
            }

            if ($report->isSubscriptionExpired()) {
                $removeSubscription = $connection->prepare(
                    'DELETE FROM service_reminder_subscriptions WHERE id = :id'
                );
                $removeSubscription->execute(['id' => $row['subscription_id']]);
            } else {
                $failedCount++;
            }
            $removeDispatch = $connection->prepare('DELETE FROM service_reminder_dispatches WHERE id = :id');
            $removeDispatch->execute(['id' => $dispatchId]);
            error_log('Nie udało się wysłać przypomnienia Web Push. Status: '
                . (string) ($report->getResponse()?->getStatusCode() ?? 'brak odpowiedzi'));
        } catch (Throwable $exception) {
            $removeDispatch = $connection->prepare('DELETE FROM service_reminder_dispatches WHERE id = :id');
            $removeDispatch->execute(['id' => $dispatchId]);
            $failedCount++;
            error_log('Błąd wysyłania przypomnienia Web Push. Kod: ' . $exception->getCode());
        }
    }

    printf("Service reminders sent: %d; failed: %d\n", $sentCount, $failedCount);
} catch (Throwable $exception) {
    error_log('Nie udało się uruchomić harmonogramu przypomnień. Kod: ' . $exception->getCode());
    fwrite(STDERR, "Service reminder scheduler failed. Check the server error log.\n");
    exit(1);
}
