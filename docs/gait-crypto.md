# Moduł kryptograficzny GAiT

Moduł jest niezależny od bazy danych, sesji i endpointów; nie jest jeszcze
podłączony do aplikacji. Nie przeprowadza migracji ani rotacji. Przed
integracją należy zatwierdzić i przetestować sposób przechowywania szyfrogramu,
limity danych oraz obsługę błędów w aplikacji.

## Elementy i interfejs

- `KeyProvider` udostępnia identyfikator aktywnego klucza oraz klucz dla
  dozwolonego identyfikatora. Testy mogą wstrzyknąć osobną implementację.
- `FileKeyProvider` przyjmuje jawną mapę identyfikatorów na bezwzględne
  ścieżki plików. Nie tworzy plików ani nie składa ścieżek z identyfikatora.
- `Validation` sprawdza identyfikatory, długość klucza, hasło i ID użytkownika.
- `Envelope` koduje i weryfikuje strukturę formatu.
- `GaitPasswordCrypto` udostępnia `encrypt($password, $userId)`,
  `decrypt($envelope, $userId)` i `inspect($envelope)`.

Hasło jest niepustym ciągiem 1–4096 bajtów; identyfikator użytkownika jest
dodatnią liczbą całkowitą PHP. Ograniczenia są częścią wersji interfejsu
i wymagają weryfikacji przed integracją z rzeczywistymi danymi.
`inspect` sprawdza jedynie strukturę i zwraca `version` oraz `key_id`.
Metadane nie są zaufane przed pomyślną weryfikacją przez `decrypt`.

## Format binarny wersji 1

Wszystkie długości są liczone w bajtach. Koperta nie jest tekstem ani Base64.
Nie zawiera klucza. Rozmiar minimalny to 47 bajtów, maksymalny to 4173 bajty.

| Pole | Długość | Zawartość |
|---|---:|---|
| Magic | 3 | ASCII `GCT` |
| Wersja | 1 | bajt `0x01` |
| Długość ID klucza | 1 | 1–32 |
| ID klucza | 1–32 | ASCII: pierwszy znak litera lub `_`; pozostałe litera, cyfra, `_` lub `-` |
| Nonce | 24 | nowe losowe bajty `random_bytes()` dla każdego szyfrowania |
| Szyfrogram i tag | 17–4112 | wynik Sodium; tag 16 bajtów na końcu |

Wersja, długości, alfabet ID i długość pozostałych pól są sprawdzane przed
odszyfrowaniem. Nieznana wersja lub błędna struktura są odrzucane. Integralność
nonce, ID klucza, wersji i szyfrogramu jest potwierdzana przez AEAD.

## AAD

AAD jest sklejane jako bajty w następującej kolejności:

1. ASCII `Graficon`, bajt `00`, ASCII `gait-password`, bajt `00`;
2. wersja jako jeden bajt;
3. długość ID klucza jako jeden bajt, następnie ID klucza w ASCII;
4. długość dziesiętnego ID użytkownika jako 4-bajtowa liczba bez znaku,
   big-endian, następnie dodatnie ID jako ASCII bez zer wiodących.

Te same zasady obowiązują przy szyfrowaniu i deszyfrowaniu. Niepoprawny
kontekst użytkownika lub zmiana uwierzytelnionych danych oznacza błąd.
AAD nie wykrywa przywrócenia starszego, autentycznego szyfrogramu tego samego
użytkownika. Stabilność identyfikatorów przy odtwarzaniu bazy wymaga uwagi.

## Dostawca i przechowywanie kluczy

Przyszły kod integracyjny może utworzyć `FileKeyProvider` z identyfikatorem
aktywnego klucza i mapą, np. `['current' => $configuredAbsolutePath]`.
Wartość ścieżki należy dostarczyć z zaufanej konfiguracji serwera, nie
z bazy ani żądania użytkownika. Sam moduł nie dostarcza konfiguracji wdrożenia.

Każdy plik musi zawierać dokładnie 32 surowe bajty; nie Base64 ani tekst
szesnastkowy i bez dodanego znaku nowej linii. Klucze, ich kopie i pliki
konfiguracyjne zawierające dane wrażliwe przechowywać poza repozytorium,
bazą i publicznym katalogiem strony. Dostęp ograniczyć do procesu PHP
i uprawnionych administratorów. Uprawnienia i izolację hostingu sprawdza
administrator; moduł ich nie konfiguruje ani nie weryfikuje.

Mapa może zawierać poprzednie klucze do odczytu. Nowe szyfrowanie używa
wyłącznie aktywnego ID. Przyszła rotacja będzie wymagać osobnej procedury,
kontroli współbieżności, kopii starych kluczy i weryfikacji; nie jest tu
implementowana. Utrata wszystkich kopii właściwego klucza uniemożliwia
odszyfrowanie związanych z nim haseł.

## Błędy i ograniczenia

Brak Sodium, niedozwolony identyfikator, niedostępny plik, błędna długość
klucza, format lub uwierzytelnienie powodują `CryptoException`; nie ma
automatycznego generowania klucza, alternatywnego algorytmu ani fallbacku
do tekstu jawnego. Brak entropii zgłaszany jest przez `random_bytes()` jako
wyjątek. Wywołujący musi obsłużyć błędy bez logowania danych wejściowych,
kluczy, kopert ani szczegółów połączeń; nie wolno nadpisywać danych po błędzie.
Szyfrowanie bazy nie chroni przed dostępem do procesu PHP posiadającego klucz.
PHP może tworzyć kopie stringów, więc nie da się zagwarantować wymazania
wszystkich kopii hasła i klucza z pamięci.

## Testy

Wymagany jest PHP CLI z Sodium i funkcjami XChaCha20-Poly1305-IETF:

```text
php tests/gait-crypto-test.php
```

W teście używane są wyłącznie syntetyczne dane. Test dostawcy tworzy i usuwa
plik tymczasowy zawierający syntetyczny klucz. Do testu braku rozszerzenia,
w środowisku gdzie `-n` nie ładuje Sodium:

```text
php -n tests/gait-crypto-test.php --no-sodium
```

Na Windows w lokalnym MAMP można jednorazowo przekazać istniejącą bibliotekę
przy pomocy `-n -d extension=<bezwzględna-ścieżka-do-php_sodium.dll>`.
Nie wymaga to zmiany `php.ini`.
