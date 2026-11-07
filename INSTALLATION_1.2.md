# Graficon 1.2 - Instrukcja wdrożenia

## 📋 Wymagania systemowe

- **PHP**: 7.4+ (zalecane 8.0+)
- **MySQL**: 5.7+ (zalecane 8.0+)
- **Server web**: Apache z mod_rewrite (lub inny wspierający URL rewriting)
- **Charset**: UTF-8

---

## ⚡ Szybki start (aktualizacja z 1.1)

### Krok 1: Backup

```bash
# Backup bazy danych
mysqldump -u root -p graficon > graficon_backup_$(date +%Y%m%d).sql

# Backup aplikacji
cp -r Projekt-graficon Projekt-graficon-backup
```

### Krok 2: Rozpakowywanie

```bash
cd /ścieżka/do/webroot
unzip Projekt-graficon-1.2.zip
cd Projekt-graficon
```

### Krok 3: Weryfikacja konfiguracji

Sprawdź plik `api/config.php`:

```php
// Powinna być taka struktura:
$connection = new PDO(
    'mysql:host=localhost;port=3306;dbname=graficon;charset=utf8mb4',
    'root',  // ← sprawdź użytkownika
    'root',  // ← sprawdź hasło
    [...]
);
```

**WAŻNE**: Na produkcji zmień hasło z default'owego 'root' na silne hasło!

### Krok 4: Uprawnienia plików

```bash
# Katalogi muszą mieć uprawnienia zapisu (jeśli aplikacja tworzy logi/cache)
chmod -R 755 .
chmod -R 775 temp/ cache/ logs/ (jeśli istnieją)

# Opcjonalnie: właściciel www-server
chown -R www-data:www-data .
```

### Krok 5: Test

Otwórz w przeglądarce:
```
http://localhost:8888/Projekt-graficon/
```

Powinna zobaczyć stronę logowania.

---

## 🔧 Konfiguracja produkcyjna

### 1. Bezpieczeństwo bazy danych

**Przed wdrożeniem na serwer produkcyjny:**

```bash
# Zmień hasło w api/config.php
nano api/config.php
```

Zmień:
```php
// ❌ ŹRÓDŁO (dangerous)
'root',   // user
'root',   // password

// ✅ DOCELOWE (secure)
'graficon_user',        // user
'very_strong_password', // password
```

Stwórz nowego użytkownika w MySQL:
```sql
CREATE USER 'graficon_user'@'localhost' IDENTIFIED BY 'very_strong_password';
GRANT ALL PRIVILEGES ON graficon.* TO 'graficon_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2. HTTPS

**Zawsze używaj HTTPS na produkcji!**

Jeśli masz Let's Encrypt:
```bash
certbot certonly --apache -d your-domain.com
```

Konfiguracja Apache:
```apache
<VirtualHost *:443>
    ServerName your-domain.com
    DocumentRoot /var/www/Projekt-graficon
    
    SSLEngine on
    SSLCertificateFile /etc/letsencrypt/live/your-domain.com/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/your-domain.com/privkey.pem
    
    <Directory /var/www/Projekt-graficon>
        Options -Indexes
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>

# Redirect HTTP → HTTPS
<VirtualHost *:80>
    ServerName your-domain.com
    Redirect permanent / https://your-domain.com/
</VirtualHost>
```

### 3. PHP Security

Edytuj `php.ini`:
```ini
; Wyłącz dangerous functions
disable_functions = exec,passthru,shell_exec,system,proc_open,popen,curl_exec,curl_multi_exec,parse_ini_file,show_source

; Ograniczenia pamięci
memory_limit = 128M
max_execution_time = 30

; Upload limits
upload_max_filesize = 20M
post_max_size = 20M

; Sesje
session.cookie_httponly = On
session.cookie_secure = On (jeśli HTTPS)
session.cookie_samesite = Strict
```

### 4. Web Server Hardening

Apache:
```apache
# Ukryj wersję Apache
Header always unset "X-Powered-By"
Header unset "X-Powered-By"
Header always unset "Server"
Header unset "Server"

# Bezpieczeństwo nagłówków
Header set X-Content-Type-Options "nosniff"
Header set X-Frame-Options "SAMEORIGIN"
Header set X-XSS-Protection "1; mode=block"
Header set Referrer-Policy "strict-origin-when-cross-origin"
```

### 5. Backup Strategy

**Automatyczne backup'i:**

```bash
#!/bin/bash
# /usr/local/bin/graficon-backup.sh

BACKUP_DIR="/backups/graficon"
DATE=$(date +%Y%m%d_%H%M%S)

# MySQL backup
mysqldump -u graficon_user -p'very_strong_password' graficon > \
    $BACKUP_DIR/graficon_db_$DATE.sql

# Application backup
tar -czf $BACKUP_DIR/graficon_app_$DATE.tar.gz \
    /var/www/Projekt-graficon

# Keep last 30 days only
find $BACKUP_DIR -name "*.sql" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete
```

Dodaj do crontab:
```bash
crontab -e
# Backup o 2:00 każdego dnia
0 2 * * * /usr/local/bin/graficon-backup.sh
```

---

## 🧪 Testing po aktualizacji

### 1. Funkcjonalność ZTM

```bash
# Zaloguj się do aplikacji
# Ustaw w ustawieniach miasta: Gdańsk + Poznań
# Sprawdź czy:
# - Komunikaty ZTM się ładują
# - Są komunikaty z obu miast
# - Są wyświetlane z odpowiednimi kolorami (czerwony/niebieski)
# - Klikanie na komunikat przenosi do konkretnego artykułu
# - Przyciski "Oficjalna strona ZTM" są widoczne
```

### 2. Czas pracy

```bash
# Sprawdź homepage:
# - Tabela z najbliższymi służbami pokazuje kolumnę "Czas pracy"
# - Format wygląda OK (np. "8h", "8h 30m")

# Sprawdź grafik:
# - Zarówno aktualne jak i ukończone służby mają "Czas pracy"
```

### 3. Responsywność

```bash
# Urządzenie z Gdańsk/Poznań:
# - Obie sekcje wyświetlone obok siebie

# Urządzenie bez Gdańsk/Poznań (tylko "Inne"):
# - Sekcja GAiT zajmuje całą szerokość
# - Sekcja ZTM nie jest widoczna
```

### 4. Testy na różnych urządzeniach

- Desktop (1920px+)
- Tablet (768px - 1024px)
- Mobile (< 768px)

Browser DevTools: F12 → Responsive Mode

---

## 🚨 Troubleshooting

### Problem: "Brak komunikatów ZTM"

**Przyczyny:**
1. User nie ma Gdańska/Poznania w ustawieniach (→ OK, ZTM się ukrywa)
2. ZTM API zwraca 500 error

**Rozwiązanie:**
```bash
# Sprawdzę API response
curl http://localhost:8888/api/ztm-komunikaty.php

# Jeśli error 500:
tail -f /var/log/apache2/error.log
# Sprawdź błędy PHP
```

### Problem: "Czas pracy nie pokazuje się"

**Przyczyny:**
1. Usługa nie ma ustawionego czasu rozpoczęcia/zakończenia
2. Format czasu w BD jest inny (nie HH:MM)

**Rozwiązanie:**
```bash
# Sprawdzę tabelę w bazie
mysql -u root -p graficon
SELECT id, time_start, time_end FROM uslugi LIMIT 5;
# Powinno być: "08:00" - "16:00"
```

### Problem: "Połączenie z bazą odrzucone"

**Przyczyny:**
1. Zły użytkownik/hasło w `api/config.php`
2. MySQL nie działa
3. Firewall blokuje port 3306

**Rozwiązanie:**
```bash
# Sprawdzę MySQL
mysql -u root -p
SELECT VERSION();

# Sprawdzę config.php
grep -A5 "new PDO" api/config.php
# Upewnij się że user/password są prawidłowe

# Test połączenia
php -r "
require 'api/config.php';
echo 'Połączenie OK' . PHP_EOL;
"
```

### Problem: "ZTM Poznań nie ładuje się"

**Przyczyny:**
1. Strona www.ztm.poznan.pl się zmieniła (zmiana HTML)
2. Timeout przy pobieraniu strony
3. Rate limiting

**Rozwiązanie:**
```bash
# Sprawdzę czy strona odpowiada
curl -I https://www.ztm.poznan.pl/komunikaty/

# Jeśli 200 OK:
# - Scraper może być stary (zmienił się HTML)
# - Trzeba zaktualizować regex w fetchPoznanKomunikaty()

# Jeśli > 10s response time:
# - Zwiększ timeout w api/ztm-komunikaty.php (linia 20):
CURLOPT_TIMEOUT => 15,  // Zamiast 10
```

---

## 📊 Monitoring

### Logs do obserwacji

```bash
# Apache errors
tail -f /var/log/apache2/error.log

# Application errors (jeśli istnieją)
tail -f /var/www/Projekt-graficon/logs/error.log

# MySQL errors
tail -f /var/log/mysql/error.log
```

### Health check script

```bash
#!/bin/bash
# /usr/local/bin/graficon-health-check.sh

echo "Checking Graficon health..."

# Check web server
STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8888/Projekt-graficon/)
if [ "$STATUS" -ne 200 ]; then
    echo "❌ Web server error: $STATUS"
else
    echo "✅ Web server OK"
fi

# Check database
mysql -u graficon_user -p'password' -e "SELECT 1" graficon > /dev/null 2>&1
if [ $? -ne 0 ]; then
    echo "❌ Database connection failed"
else
    echo "✅ Database OK"
fi

# Check API
API_RESPONSE=$(curl -s http://localhost:8888/api/ztm-komunikaty.php)
if echo "$API_RESPONSE" | grep -q '"items"'; then
    echo "✅ ZTM API OK"
else
    echo "❌ ZTM API error"
fi
```

Dodaj do crontab:
```bash
crontab -e
# Check every hour
0 * * * * /usr/local/bin/graficon-health-check.sh | mail -s "Graficon Health Check" admin@example.com
```

---

## 📞 Support

Jeśli masz pytania lub problemy:
1. Sprawdzę logs (patrz Troubleshooting wyżej)
2. Sprawdzę czy wersja PHP jest wystarczająco nowa (`php -v`)
3. Sprawdzę czy MySQL zawiera tabelę `user_employments` z kolumną `city`

---

**Powodzenia w wdrożeniu! 🚀**
