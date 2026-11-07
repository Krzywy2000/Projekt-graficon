# Graficon 1.2 - Release Notes

**Data wydania:** 7 listopada 2026
**Typ wydania:** Produkcyjne

---

## 🎯 Nowe funkcje

### 1. **Multi-city ZTM Communications (Gdańsk + Poznań)**
- Aplikacja teraz wspiera komunikaty ZTM z dwóch miast: Gdańska i Poznania
- Komunikaty automatycznie pobierane z:
  - **ZTM Gdańsk**: RSS feed (https://www.gdansk.pl/subpages/rss/komunikaty_ztm_rss.xml)
  - **ZTM Poznań**: Web scraping (https://www.ztm.poznan.pl/komunikaty/)
- Komunikaty wyświetlane razem, posortowane chronologicznie (najnowsze pierwsza)

### 2. **Kolorowe odznaczenia miast**
- Komunikaty z Gdańska: **czerwony badge** "ZTM Gdańsk"
- Komunikaty z Poznania: **niebieski badge** "ZTM Poznań"
- Łatwa wizualna identyfikacja źródła komunikatu

### 3. **Daty obowiązywania dla Poznania**
- ZTM Poznań: wyświetlane są **daty obowiązywania** komunikatu (zamiast daty publikacji)
- Format: DD.MM.YYYY
- Dane pobierane bezpośrednio ze strony ZTM Poznania

### 4. **Bezpośrednie linki do artykułów**
- Komunikaty ZTM Gdańsk: linkują do konkretnych artykułów na stronie ZTM Gdańsk
- Komunikaty ZTM Poznań: linkują do konkretnych artykułów na stronie ZTM Poznań
- Wcześniej: wszystkie linkowane do ogólnych stron komunikatów

### 5. **Dynamiczne linki do stron głównych ZTM**
- W sekcji "Komunikaty ZTM" wyświetlane są przyciski do oficjalnych stron ZTM
- Przyciski generowane na podstawie ustawień użytkownika:
  - User ma Gdańsk w ustawieniach → przycisk "Oficjalna strona ZTM Gdańsk"
  - User ma Poznań w ustawieniach → przycisk "Oficjalna strona ZTM Poznań"
  - User ma oba miasta → oba przyciski
  - User ma tylko "Inne" → sekcja ZTM się nie wyświetla

### 6. **Czas pracy w służbach**
- Dodana kolumna "Czas pracy" we wszystkich widokach:
  - **Homepage**: tabela z najbliższymi służbami
  - **Grafik służb**: zarówno w aktualnych jak i ukończonych służbach
  - **Eksport PDF**: czas pracy widoczny w pliku PDF
- Format wyświetlania: "Xh" lub "Xh Ym" (np. "8h", "8h 30m")
- Automatyczne obsługiwanie nocnych zmian (gdy koniec < początek)

### 7. **Responsywny layout dla sekcji GAiT**
- Gdy ZTM sekcja nie jest dostępna (user brak miast wspieranych):
  - Sekcja "Komunikaty GAiT" automatycznie rozszerza się na **całą szerokość**
  - Na xxl breakpoincie zajmuje 100% zamiast 50%
- Gdy ZTM sekcja jest dostępna:
  - Obie sekcje wyświetlane **obok siebie** (każda 50% szerokości)

---

## 🔧 Zmiany techniczne

### Backend (PHP)
- **api/ztm-komunikaty.php**: Kompletna refaktoryzacja
  - Usunięty hardcoded fallback do Gdańska
  - Nowa funkcja `fetchPoznanKomunikaty()` ze scrapingiem danych
  - Normalizacja nazw miast (obsługa różnych encoding'ów)
  - Sortowanie komunikatów po dacie (najnowsze pierwsze)
  - API zwraca teraz tablicę miast użytkownika (`cities` field)

### Frontend (JavaScript)
- **assets/index.js**: 
  - Nowa funkcja `calculateServiceDuration()` dla obliczania czasu pracy
  - Dynamiczne generowanie przycisków ZTM na podstawie API response
  - Logika ukrywania/pokazywania sekcji ZTM
  - Dynamiczna zmiana klas Bootstrap dla responsywności GAiT

### HTML
- **index.html**:
  - Dodane ID `ztm-section` dla kontroli widoczności
  - Dodane ID `gait-announcements-section` dla responsywności
  - Nowy kontener `ztm-links` dla dynamicznych przycisków

### Baza danych
- ✅ **Brak nowych migracji** - funkcjonalność opiera się na istniejących tabelach
- Wykorzystywane istniejące pola:
  - `user_employments.city` - do określenia miast użytkownika

---

## ⚙️ Instrukcja aktualizacji z wersji 1.1

### Dla średni poziom inżyniera/administratora

1. **Wykonaj backup** bazy danych i aplikacji
   ```bash
   mysqldump -u root -p graficon > graficon_backup_1.1.sql
   cp -r Projekt-graficon Projekt-graficon-1.1-backup
   ```

2. **Rozpakuj archiwum 1.2**
   ```bash
   unzip Projekt-graficon-1.2.zip
   cd Projekt-graficon
   ```

3. **Skopiuj konfigurację z wersji 1.1** (jeśli różni się od default'owej)
   - `api/config.php` - sprawdź czy połączenie z BD jest poprawne
   - Jeśli masz custom konfigurację, zapamiętaj ją i włącz do nowej wersji

4. **Nie wymagane**:
   - Żadne migracje bazy danych
   - Żadne nowe tabele
   - Bez resetowania danych

5. **Testowanie** przed wdrożeniem na produkcję
   - Sprawdzić czy komunikaty ZTM się ładują
   - Sprawdzić czy czas pracy się wyświetla we wszystkich miejscach
   - Sprawdzić responsywność na urządzeniach mobilnych

### Dla zaawansowany DevOps

```bash
# Backup
mysqldump -u root -p graficon > graficon_v1.2_$(date +%Y%m%d_%H%M%S).sql
git tag -a v1.1-prod -m "Production backup before 1.2 upgrade"
git commit -am "Pre-release 1.2 checkpoint"

# Deploy
unzip Projekt-graficon-1.2.zip -d /var/www/html/
cd /var/www/html/Projekt-graficon

# Verifikacja
curl http://localhost:8000/api/ztm-komunikaty.php | jq '.cities'
# Powinno zwrócić: ["Gdańsk", "Poznań"] (lub podzbiór w zależności od użytkownika)

# Cache clear (jeśli aplikacja używa cache)
rm -rf temp/cache/*
```

---

## 🐛 Znane ograniczenia

1. **ZTM Poznań - Web scraping**
   - Jeśli strona www.ztm.poznan.pl zmieni strukturę HTML, scraper może przestać działać
   - **Rozwiązanie**: Przygotować oficjalny RSS feed od ZTM Poznań lub API

2. **Encoding miast w bazie**
   - Baza może zawierać różne warianty encoding'ów dla polskich znaków
   - Aplikacja obsługuje to poprzez flexible string matching
   - **Uwaga**: Normalizacja działa, ale idealne byłoby ujednolicić encoding w bazie

3. **Limit komunikatów**
   - API zwraca maksymalnie **20 najnowszych komunikatów** (z obu miast łącznie)
   - Jeśli Gdańsk ma 15 komunikatów, a Poznań 10, zwrócony zostanie top 20 posortowany chronologicznie

---

## 📝 Szczegółowe zmiany w kodzie

### Pliki modyfikowane:
- `api/ztm-komunikaty.php` - +150 linii (scraper Poznania, normalizacja miast)
- `assets/index.js` - +60 linii (dynamiczne przyciski, responsywność)
- `index.html` - +2 linie (dodane ID'y dla JS)
- `assets/grafik.js` - +50 linii (czas pracy w grafiku)
- `pages/grafik.html` - +3 linie (nowe nagłówki kolumn)

### Pliki bez zmian:
- Wszystkie strony logowania i ustawień
- Struktura bazy danych
- API endpoints (poza zmianami wewnątrz ztm-komunikaty.php)

---

## 🚀 Plany na przyszłe wersje

### Wersja 1.3 (planowana)
- [ ] Obsługa więcej miast (Wrocław, Kraków, etc.)
- [ ] Cachowanie danych ZTM (zmniejszenie obciążenia sieci)
- [ ] Integracja z ZTM Poznań poprzez oficjalne API (zamiast scrapingu)

### Wersja 2.0 (długoterminowy plan)
- [ ] Zaawansowane bezpieczeństwo - szyfrowanie haseł GAiT
- [ ] Two-factor authentication (2FA)
- [ ] Zaawansowana autoryzacja (role-based access control)
- [ ] Modernizacja UI/UX

---

## 📞 Wsparcie i raportowanie błędów

Jeśli odkryjesz błąd lub masz sugestię:
1. Sprawdź Developer Console w przeglądarce (F12 → Console)
2. Sprawdzenie logs aplikacji w `temp/` (jeśli istnieją)
3. Raportuj z załączonym stacktrace'em

---

**Dziękujemy za korzystanie z Grafikona! 🎉**

Wersja 1.2 wprowadza znacznie lepszą obsługę miast i komunikatów. Czekamy na Twoją opinię!
