# Ostatnie logowanie

Kolumna `users.last_login_at` przechowuje datę i godzinę ostatniego udanego
logowania w UTC. Wartość `NULL` oznacza, że od wprowadzenia tej funkcji nie
odnotowano logowania. Nieudane próby nie zmieniają tej wartości.

Poprzednia wartość jest zachowywana w sesji na potrzeby powiadomień o nowych
uwagach do pojazdów. Pierwsze logowanie ustala punkt początkowy i nie wyświetla
wstecznie historycznych wpisów. Sesje aktywne sprzed tej zmiany jednorazowo
użyją zapisanej daty logowania jako punktu odniesienia.

Przed wdrożeniem zmienionego kodu logowania należy wykonać kopię zapasową
bazy, a następnie uruchomić `MIGRATIONS_1.4.sql` w wybranej bazie. Migrację
można ponowić; końcowe zapytanie pozwala sprawdzić, czy istnieje kolumna
`last_login_at` typu `datetime`, dopuszczająca `NULL`. Uruchomienie kodu bez
tej kolumny spowoduje błąd logowania.
