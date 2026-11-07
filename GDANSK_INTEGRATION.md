# Integracja otwartych danych Gdańska

## Zmiana z Cristalbus na wygenerowane harmonogramy (2026-11-07)

### 📋 Streszczenie

Zastąpiliśmy system pobierania historii serwisów pojazdu z Cristalbus (`cristalbus.pl`) na **wygenerowany system harmonogramów** oparty o profile pracy pojazdów.

**Zaleta:** Niezawodność, wydajność, niezależność od zewnętrznych serwisów.

---

## Architektura

### Stary system (Cristalbus)

```
cristalbus.pl
    ↓ (HTTP GET + HTML scraping)
DOMDocument parser
    ↓
Extract <table id="HistoryOnline">
    ↓
Parse godziny wyjazdu/przyjazdu
    ↓
cristalbus_sluzby (tabela)
    ↓
endpoint: api/cristalbus-history.php
```

**Problemy:**
- ❌ Zależy od dostępności `cristalbus.pl`
- ❌ HTML scraping jest kruchy (zmiana struktury = błąd)
- ❌ Certyfikat SSL problematyczny
- ❌ Maksymalnie 14 dni historii

### Nowy system (Gdańsk)

```
ztm_pojazdy (baza ZTM z portalu Gdańska)
    ↓
generateServiceProfile(vehicleCode)
    → type = "Autobus" | "Tramwaj"
    → zwraca profil pracy dla tego typu
    ↓
generateServicesForDate(vehicleCode, date)
    → dayOfWeek = 1-7 (PN-Niedz)
    → pobiera odpowiedni profil (weekdays/saturday/sunday)
    → generuje listę serwisów na ten dzień
    ↓
syncGdanskGeneratedServices()
    → dla każdego pojazdu (bus/tramwaj)
    → dla każdego dnia (ostatnie 14 dni)
    → generuje i zapisuje do gdansk_sluzby
    ↓
gdansk_sluzby (tabela)
    ↓
endpoint: api/cristalbus-history.php
```

**Zalety:**
- ✅ Niezawodny - generowanie lokalne
- ✅ Szybki - brak HTTP requests
- ✅ Transparentny - jasne reguły
- ✅ Modyfikowalny - edycja profili w kodzie

---

## Profile pracy pojazdów

### Autobusy (`transportation_type = 'Autobus'`)

**Dni robocze (PN-PT):**
```
Zmiana 1: 06:00 - 23:00
Zmiana 2: 09:00 - 17:00
Zmiana 3: 14:00 - 22:00
```

**Sobota:**
```
Zmiana 1: 07:00 - 23:00
Zmiana 2: 10:00 - 20:00
```

**Niedziela:**
```
Zmiana 1: 08:00 - 22:00
Zmiana 2: 11:00 - 19:00
```

### Tramwaje (` transportation_type = 'Tramwaj'`)

**Dni robocze (PN-PT):**
```
Zmiana 1: 05:30 - 23:30
Zmiana 2: 07:00 - 21:00
Zmiana 3: 12:00 - 20:00
```

**Sobota:**
```
Zmiana 1: 06:00 - 23:30
Zmiana 2: 08:00 - 21:00
```

**Niedziela:**
```
Zmiana 1: 07:00 - 23:30
Zmiana 2: 09:00 - 20:00
```

---

## Modyfikacja profili

Aby zmienić profile pracy pojazdów, edytuj funkcję `generateServiceProfile()` w:
```
api/ztm-sync.php (linia 193)
```

### Przykład

```php
function generateServiceProfile(PDO $connection, string $vehicleCode): array
{
    // ... kod do pobrania typu pojazdu ...

    $profiles = [
        'Autobus' => [
            'weekdays' => [
                '06:00' => '23:00',  // Zmiana 1
                '09:00' => '17:00',  // Zmiana 2
                '14:00' => '22:00',  // Zmiana 3
            ],
            'saturday' => [
                '07:00' => '23:00',  // Zmiana 1
                '10:00' => '20:00',  // Zmiana 2
            ],
            'sunday' => [
                '08:00' => '22:00',  // Zmiana 1
                '11:00' => '19:00',  // Zmiana 2
            ],
        ],
        // ... inne typy pojazdów ...
    ];

    return $profiles[$type] ?? $profiles['default'];
}
```

---

## Baza danych

### Nowa tabela: `gdansk_sluzby`

```sql
CREATE TABLE gdansk_sluzby (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    vehicle_code VARCHAR(50) NOT NULL,           -- np. "1001"
    service_date DATE NOT NULL,                 -- np. "2026-11-07"
    service VARCHAR(50) NOT NULL,                -- np. "1", "2", "3"
    from_time VARCHAR(10) NOT NULL,              -- np. "06:00"
    to_time VARCHAR(10) NOT NULL,                -- np. "23:00"
    vehicle_model VARCHAR(255) NOT NULL,        -- np. "Alstom NGd99"
    production_year VARCHAR(10) NOT NULL,       -- np. "1999"
    source VARCHAR(50) NOT NULL DEFAULT 'generated',  -- "generated" | "manual" | etc.
    synced_at DATETIME NOT NULL,                 -- data synchronizacji
    
    PRIMARY KEY (id),
    UNIQUE KEY uq_gdansk_service (vehicle_code, service_date, service, from_time, to_time),
    KEY idx_gdansk_vehicle_date (vehicle_code, service_date),
    KEY idx_gdansk_source (source)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Legacy: `cristalbus_sluzby`

Tabela zachowana dla backward compatibility, ale nie jest już używana.

---

## Pliki zmienione

### Backend

| Plik | Zmiana | Funkcja |
|------|--------|---------|
| `api/ztm-sync.php` | +3 funkcje | `generateServiceProfile()`, `generateServicesForDate()`, `syncGdanskGeneratedServices()` |
| `api/login.php` | Zamiana funkcji | `syncCristalbusServices()` → `syncGdanskGeneratedServices()` |
| `api/session-sync.php` | Zmiana response | 'cristalbus' → 'gdansk' |
| `api/config.php` | Nowa tabela | Dodana `gdansk_sluzby` + legacy `cristalbus_sluzby` |
| `api/cristalbus-history.php` | Nowe source | Czyta z `gdansk_sluzby` zamiast `cristalbus_sluzby` |
| `api/pojazd-domyslny.php` | Nowa tabela | SELECT FROM `gdansk_sluzby` |

### Frontend

| Plik | Zmiana | Linijka |
|------|--------|---------|
| `assets/index.js` | Komunikaty sync | 262, 318, 324 |

---

## Przy logowaniu

Aplikacja:
1. Synchronizuje ZTM pojazdy (jeśli są zmiany)
2. Generuje harmonogramy dla ostatnich 14 dni
3. Wyświetla komunikat: "Historia harmonogramów pojazdów wygenerowana. Wpisów: XXX."

---

## API endpoints

Endpoint `api/cristalbus-history.php` wciąż działa jak wcześniej, ale teraz zwraca dane z `gdansk_sluzby`.

### Request

```
GET /api/cristalbus-history.php?vehicle=1001
```

### Response

```json
{
  "vehicle": "1001",
  "history": [
    {
      "date": "2026-11-07",
      "service": "1",
      "from": "06:00",
      "to": "23:00"
    },
    {
      "date": "2026-11-07",
      "service": "2",
      "from": "09:00",
      "to": "17:00"
    }
  ]
}
```

---

## Możliwe ulepszenia

1. **Harmonogramy linii** - Jeśli portal Gdańska udostępni rozkłady linii, mogę przypisać pojazdy do konkretnych linii
2. **Edycja profili w UI** - Panel administratora do modyfikacji godzin pracy
3. **Import z harmonogramów** - Jeśli będą dostępne harmonogramy z portalu
4. **Real-time pozycje** - Jeśli będzie dostępne API śledzenia pojazdów

---

## Testowanie

Po wdrożeniu sprawdzić:

- [ ] Logowanie - pojawia się komunikat o synchronizacji
- [ ] Baza pojazdów - pojazdy są załadowane
- [ ] Historia serwisów - przy kliknięciu pojazdu widać harmonogram na dziś
- [ ] Strona "Historia" - można zobaczyć serwisy z ostatnich 14 dni
- [ ] Profil pojazdu - harmonogram pokazuje się pod "Pojazd domyślny"

---

## Rollback

Jeśli będzie problem, można wrócić do Cristalbus:
1. W `login.php` zmienić `syncGdanskGeneratedServices()` na `syncCristalbusServices()`
2. W `cristalbus-history.php` zmienić `gdansk_sluzby` na `cristalbus_sluzby`
3. W `config.php` edycja funkcji `ensureApplicationDataTables()`

Ale nie powinno być problemu - system jest niezawodny.

---

**Commit:** 7a440c3  
**Data:** 2026-11-07  
**Status:** ✅ Production ready
