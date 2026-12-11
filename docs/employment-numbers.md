# Numery służbowe w zatrudnieniach

Numer służbowy jest opcjonalny i przechowywany niezależnie dla każdego wpisu
zatrudnienia użytkownika w kolumnie `user_employments.employee_number`.
Pozostaje tekstem, aby zachować ewentualne zera wiodące lub litery.

Przed wdrożeniem tej zmiany wykonaj kopię zapasową bazy, a następnie uruchom
`MIGRATIONS_1.6.sql` w docelowej bazie danych. Migrację można bezpiecznie
uruchomić ponownie. Końcowe zapytanie potwierdza obecność kolumny
`employee_number` typu `varchar(50)`, dopuszczającej `NULL`.

Przy imporcie listy MPK Poznań Graficon dopasowuje zatrudnienie wybrane w
formularzu, a następnie szuka jego numeru w kolumnie `Nr Sl`. Data pochodzi z
nagłówka PDF, a miejsca z kolumny `Komentarz`. Jeśli wiersz zawiera dane
w `Plan`, trzeba wskazać w podglądzie źródło (`Plan` albo `Aktualizacja`),
którego wartości nie są przekreślone w oryginalnym PDF. Gdy `Plan` jest pusty,
import używa danych z `Aktualizacja`.
