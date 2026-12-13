# Konfiguracja przypomnień o służbach

Przypomnienia w otwartej aplikacji korzystają z lokalnych ustawień przeglądarki. Web Push wymaga HTTPS (poza `localhost`), wykonania migracji 1.5, instalacji zależności Composer, kluczy VAPID oraz harmonogramu uruchamianego co minutę.

## Instalacja

1. Wykonaj kopię zapasową bazy i ręcznie uruchom `MIGRATIONS_1.5.sql` na właściwej bazie. Migracja tworzy wyłącznie dwie tabele przypomnień i można ją bezpiecznie uruchomić ponownie.
2. W katalogu projektu uruchom `composer install --no-dev --optimize-autoloader`.
3. Wygeneruj parę kluczy VAPID przy użyciu biblioteki `minishlink/web-push` (`Minishlink\WebPush\VAPID::createVapidKeys()`), a następnie przechowuj ją jako zmienne środowiskowe serwera:
   - `GRAFICON_VAPID_PUBLIC_KEY`
   - `GRAFICON_VAPID_PRIVATE_KEY`
   - `GRAFICON_VAPID_SUBJECT` — adres `mailto:` lub publiczny adres HTTPS.
4. Udostępnij te same zmienne środowiskowe procesom PHP obsługującym Apache oraz zadaniu harmonogramu. Klucz prywatny nie może trafić do repozytorium, logów ani kodu frontendu.
5. W systemie Windows skonfiguruj Harmonogram zadań tak, aby co minutę uruchamiał PHP CLI z argumentem `-f "ścieżka\do\projektu\bin\send-service-reminders.php"`. Użyj PHP 8.2+ z włączonymi rozszerzeniami `curl`, `mbstring` i `openssl`.
6. Otwórz Ustawienia w Graficonie i osobno włącz Web Push na każdym urządzeniu. Przeglądarka poprosi o zgodę na powiadomienia.

Jeśli klucze VAPID lub zależność Composer nie są skonfigurowane, przypomnienia w otwartej aplikacji nadal działają, a Web Push pozostaje wyłączony. Zmiana kluczy VAPID unieważnia istniejące subskrypcje — nie zmieniaj ich po uruchomieniu funkcji.

W MAMP dla Windows, jeśli OpenSSL zgłasza brak pliku konfiguracyjnego, ustaw `OPENSSL_CONF` na plik `openssl.cnf` z instalacji MAMP (często `bin\apache\conf\openssl.cnf`) dla procesu PHP CLI.

## Weryfikacja

- Po migracji sprawdź, czy istnieją tabele `service_reminder_subscriptions` i `service_reminder_dispatches`.
- Sprawdź log zadania Harmonogramu zadań. Skrypt wypisuje liczbę wysłanych i nieudanych przypomnień; nie zapisuje adresów subskrypcji.
- Jeśli uruchomienie harmonogramu się opóźni, niewysłane przypomnienie zostanie wysłane przy następnym uruchomieniu, o ile służba jeszcze się nie rozpoczęła. Nieudane wysyłki są ponawiane do rozpoczęcia służby, a wygasłe subskrypcje usuwane.
- Wysyłki i oczekujące próby są sprawdzane dla urządzenia, służby i jej czasu rozpoczęcia, również po zmianie wyprzedzenia. Jeśli poprzednia próba została przerwana w trakcie wysyłki, stan oczekujący jest usuwany po pięciu minutach, aby umożliwić ponowienie; w takim przypadku może powstać duplikat.
