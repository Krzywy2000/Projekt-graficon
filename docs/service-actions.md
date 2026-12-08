# Edycja i usuwanie służb

Historia pokazuje zakończone służby z grafiku. Ich edycja zmienia ten sam
rekord, a usunięcie usuwa go również z danych wykorzystywanych w statystykach.

Żądania POST do `api/edytuj-sluzbe.php` i `api/usun-sluzbe.php` wymagają
parametru `csrf_token`. Zalogowany klient pobiera go z `api/csrf-token.php`
i przesyła w formularzu lub treści żądania. Brak lub nieprawidłowy token
powoduje odpowiedź 403; uprawnienia do służby są sprawdzane niezależnie.
