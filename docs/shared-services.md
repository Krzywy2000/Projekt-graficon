# Udostępnione służby

Na stronie głównej wyświetlana jest najbliższa niezakończona służba każdego
innego użytkownika, który włączył udostępnianie. Jeśli użytkownik nie ma takiej
służby, nie pojawia się na liście.

Zalogowany klient może pobrać tę listę z `api/shared-service.php?all_users=1`;
odpowiedź jest tablicą, również gdy nie ma wyników. Dla zgodności wywołanie bez
tego parametru nadal zwraca jedną służbę lub `null`.
