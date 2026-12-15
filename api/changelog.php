<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';

session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Wymagane logowanie.'], JSON_UNESCAPED_UNICODE);
    exit;
}

const CURRENT_APP_VERSION = '1.6';

// Historia zmian pokazywana w oknie pop-up po zalogowaniu (najnowsza wersja pierwsza).
const CHANGELOG_HISTORY = [
    [
        'version' => '1.6',
        'date' => '2026-12-15',
        'items' => [
            'Dodano opcjonalny numer służbowy przypisywany osobno do każdego zatrudnienia.',
            'Dodano import listy służb MPK Poznań z PDF: aplikacja wyszukuje numer służbowy wybranego zatrudnienia, wybiera aktualizację zamiast planu, jeśli jest dostępna, i pokazuje dane do sprawdzenia przed zapisem.',
            'W panelu „Teraz i dalej” można teraz szybko uzupełnić numer pojazdu trwającej służby, jeśli nie został zapisany wcześniej.',
            'Strona Statystyk została podzielona na czytelne sekcje: podsumowanie i porównanie, czas pracy, firmy i kwoty oraz prowadzone pojazdy.',
            'Lista prowadzonych pojazdów w Statystykach pokazuje, w której firmie używano danego pojazdu i ile razy go prowadzono.',
            'Przygotowano bezpieczną, powtarzalną migrację bazy danych dodającą kolumnę numeru służbowego do zatrudnień.',
            'Statystyki pokazują trend godzin pracy i szacowanych kwot z ostatnich sześciu miesięcy; dane można też pobrać w pliku CSV.',
            'Komunikaty GAiT i ZTM można przeszukiwać jednym polem. Dodano liczniki wyników i stronicowanie list.',
            'W Grafiku widać aktywne filtry i można je szybko wyczyścić bez zmiany wybranego dnia ani sortowania.',
            'Ulepszono karty najbliższych służb na stronie głównej oraz wygląd i położenie przypomnienia o zbliżającej się służbie.',
        ],
    ],
    [
        'version' => '1.5',
        'date' => '2026-12-09',
        'items' => [
            'Na telefonie tygodniowy Grafik pokazuje całą dobę na taśmie czasu bez poziomego przewijania. Krótkie służby mają większe pola dotykowe i widoczne nazwy.',
            'Poprawiono czytelność przycisków w jasnym i ciemnym motywie, wyrównanie ich zawartości oraz wygodę dotykania przycisków i dni kalendarza na telefonie.',
            'Usunięto problem z polami wyboru, który mógł powodować zapętlenie działania i zawieszanie strony.',
            'Poprawiono wysyłkę przypomnień Web Push: po opóźnieniu harmonogramu niewysłane przypomnienie może zostać wysłane przed rozpoczęciem służby.',
            'Odświeżono interfejs Graficon Graphite & Lime: dopracowano jasny i ciemny motyw, widoki mobilne i szerokoekranowe oraz poziome logo.',
            'Ulepszono ekran logowania i rejestracji: dodano podgląd grafiku, przełączanie widoczności hasła, informację o Caps Locku oraz kontrolę minimum i zgodności haseł.',
            'Rozbudowano ekran ładowania o animowany pasek postępu, dynamiczne komunikaty i dopracowany wygląd zgodny z motywem aplikacji.',
            'Wzbogacono miesięczne widoki Grafiku i Projektu grafiku o podsumowanie, czytelniejsze wpisy oraz wyraźniejsze oznaczenia dni i konfliktów.',
            'Ujednolicono menu desktopowe i mobilne: otrzymały zaokrąglony, kartowy układ; poprawiono położenie przycisku zwijania menu, a panel „Więcej” można zamknąć gestem i nie trzeba przewijać jego zawartości.',
            'Na stronie głównej lepiej rozdzielono karty trwającej i nadchodzącej służby; poprawiono układ najbliższych dni, dodano oznaczenie służby nocnej i uspokojono wygląd zegara. Szczegóły służb pokazują też czas pracy.',
            'Uspójniono animacje rozwijania kart i sekcji oraz poprawiono wyrównanie ich treści.',
            'Ujednolicono wygląd pól wyboru w aplikacji i dopracowano wybór miesiąca i roku w filtrze Grafiku.',
            'Usprawniono Grafik: szczegóły dnia i osi czasu, oznaczenia stanów służb, kolizje, wybór wielu wpisów oraz widok listy bez zakończonych służb.',
            'Uproszczono dodawanie i edycję służb dzięki grupowaniu pól, czytelniejszej walidacji, ostrzeżeniom o kolizjach i szybkim przejściom do edycji konfliktujących służb.',
            'Dopracowano widoki Projektu grafiku, Historii służb, Bazy pojazdów, Komunikatów i Ustawień; poprawiono między innymi nawigację po długich ustawieniach.',
            'Ujednolicono wygląd okien modalnych oraz poprawiono szczegóły i karty pojazdów, w tym oznaczenie pojazdów zabytkowych.',
            'Dodano powiadomienia o nowych uwagach do pojazdów oraz listę najnowszych wpisów w Bazie pojazdów.',
            'Dodano przypomnienia o służbach w aplikacji i przez Web Push; domyślne wyprzedzenie wynosi 60 minut, a ustawienia można zmienić.',
            'Przygotowano migrację bazy danych i instrukcję konfiguracji przypomnień oraz ich cyklicznej wysyłki.',
            'Zapisuje się data ostatniego udanego logowania; raport synchronizacji pokazuje jej wynik, czas wykonania i wskazówki po błędach.',
            'Poprawiono dostępność i wygodę obsługi: widoczny fokus, etykiety i komunikaty formularzy, nawigację klawiaturą oraz ograniczenie animacji.',
        ],
    ],
    [
        'version' => '1.4',
        'date' => '2026-12-08',
        'items' => [
            'Dodano jasny motyw Graficon Graphite & Lime i poprawiono czytelność interfejsu w obu motywach.',
            'Ułatwiono korzystanie z aplikacji na telefonie: dopracowano karty, nawigację, kontrolki dotykowe i obsługę klawiaturą.',
            'Kafelki najbliższych dni na stronie głównej pokazują prawidłowe dni tygodnia i pełne daty; kliknięcie otwiera Grafik na wybranym dniu.',
            'Godziny dzisiejszych służb pozostają widoczne na stronie głównej także po ich zakończeniu.',
            'Widok tygodnia pokazuje służby na osi czasu, także gdy kończą się po północy. Przycisk „Dziś” ułatwia powrót do bieżącego dnia.',
            'Ulepszono mobilny przełącznik widoków Grafiku oraz wyrównano przyciski na kartach służb.',
            'W Historii służb można edytować i usuwać zakończone służby; po edycji wrócisz do historii.',
            'Na stronie głównej widać teraz najbliższą udostępnioną służbę każdego użytkownika, który włączył udostępnianie.',
            'Ujednolicono komunikaty ładowania, błędów i pustych wyników, aby łatwiej było zrozumieć stan danych.',
            'Na stronie głównej wyświetlane są wyniki ostatniej synchronizacji oraz godzina jej wykonania.',
            'Dodano zabezpieczenie operacji edycji i usuwania służb oraz zapisywanie daty ostatniego udanego logowania.',
        ],
    ],
    [
        'version' => '1.3',
        'date' => '2026-12-06',
        'items' => [
            'Nowy wygląd aplikacji w motywie Graficon Graphite & Lime z czytelnymi kartami, sekcjami menu i stałym paskiem bocznym na desktopie.',
            'Strona główna dostała kartę powitania z datą, dwa osobne panele trwającej i nadchodzącej służby oraz 7-dniowy widok najbliższych dni z czasami rozpoczęcia i zakończenia.',
            'Najbliższe służby poniżej 4 godzin mają żółte wyróżnienie i zegar odliczający do rozpoczęcia; trwające służby są zielone i mają zegar do końca.',
            'W Grafiku dodano widoki miesiąca, tygodnia i listy, panel szczegółów wybranego dnia oraz wyróżnienie aktualnego dnia.',
            'Widok listy służb wyróżnia trwające i nadchodzące wpisy kolorami oraz odliczaniem czasu.',
            'Zakończone służby przeniesiono do osobnej podstrony Historia służb z widokiem kafelkowym, filtrem miesiąca, wyszukiwaniem i paginacją.',
            'Komunikaty GAiT i ZTM przeniesiono do osobnej podstrony Komunikaty, a komunikaty pozostały również widoczne na stronie głównej.',
            'Menu zostało podzielone na sekcje Główne, Narzędzia, Informacje i Konto; dodano ikony Font Awesome oraz mobilne rozwijanie menu.',
            'PDF grafiku jest generowany dla miesiąca aktualnie widocznego w kalendarzu, mieści się na jednej stronie A4 i zawiera tabelę służb, dni wolne oraz statystyki miesiąca.',
            'Naprawiono odczyt grafiku oraz dane użytkownika po zmianie schematu bazy i dodano automatyczne uzupełnienie brakującej kolumny zatrudnienia city.',
            'Wersja mobilna dostała dolną nawigację z panelem Więcej wysuwanym od dołu, logo-only header oraz uproszczoną stopkę z informacją o wersji.',
            'Mobilny kalendarz, formularze, baza pojazdów i komunikaty zostały dostosowane do szerokości 320–430 px, z większymi obszarami dotykowymi i usuniętym poziomym wychodzeniem treści poza ekran.',
            'Statystyki na telefonie pokazują porównanie miesięcy, dane firm i przewidywane kwoty jako czytelne karty zamiast ściskanych wielokolumnowych tabel.',
        ],
    ],
    [
        'version' => '1.2',
        'date' => '2026-11-07',
        'items' => [
            'Nowe komunikaty wielomiasto: sekcja „Komunikaty ZTM" wyświetla wiadomości z ZTM Gdańsk (RSS) i ZTM Poznań (web scraping) z odpowiednimi znacznikami kolorów (czerwony dla Gdańska, niebieski dla Poznania).',
            'Komunikaty ZTM pokazują daty obowiązywania dla Poznania (zamiast daty dodania) oraz bezpośrednie linki do artykułów na stronach ZTM.',
            'Przyciski linków do stron głównych ZTM pojawiają się dynamicznie na podstawie miast ustawionego zatrudnienia użytkownika; sekcja ZTM ukrywa się, gdy użytkownik nie ma żadnego wspartywanego miasta.',
            'Nowa kolumna „Czas pracy" we wszystkich widokach służb (strona główna, grafik, zakończone służby, eksport PDF) pokazuje czas pracy sformatowany jako „8h" lub „8h 30m".',
            'Sekcja „Komunikaty GAiT" rozszerza się na całą szerokość strony, gdy sekcja ZTM jest ukryta, zapewniając lepsze wykorzystanie przestrzeni na ekranie.',
            'Poprawiono obsługę polskich znaków diakrytycznych w nazwie miast, aby prawidłowo rozpoznawać varianty kodowania (Gdańsk/Gda?sk, Poznań/Pozna\u0144).',
            'Zmieniono bazę pojazdów z tabeli na nowoczesny layout kart z bogatymi informacjami: zdjęcia pojazdów, badge\'ami operatorów, marką i rokiem produkcji; grida jest w pełni responsywna (1 kolumna na telefonie, auto-fill na desktopie).',
            'Przywrócono synchronizację Cristalbus z historią pojazdów i numerami linii; historia pojazdu pokazuje konkretne linie publiczne ZTM zamiast numerów serwisów.',
            'Naprawiono parsowanie godzin w historii pojazdów Cristalbus poprzez dokładne szukanie formatu HH:MM; eliminuje fałszywe pozytywne i niezawodnie parsuje wszystkie 200+ usług dziennie.',
            'Migracja harmonogramów pojazdów z Cristalbus na generowanie z otwartych danych Gdańska (niezawodne, historyczne do 14 dni); dodano nowe profile pojazdów dla autobusów i tramwajów z różnymi godzinami pracy dla dni roboczych, weekendu i niedziel.',
            'Krypto moduł GAiT: dodano obsługę szyfrowania haseł GAiT z obsługą wielu kluczy (rotacja bezpieczna); przygotowanie do przyszłych funkcji zabezpieczeń.',
            'Dokumentacja: dodano pełny opis integracji otwartych danych Gdańska i aktualizacji kart pojazdów.',
        ],
    ],
    [
        'version' => '1.11',
        'date' => '2026-11-06',
        'items' => [
            'Poprawiono mobilny widok komunikatów GAiT; sekcja jest dostępna tylko przy włączonej synchronizacji i zapisanych danych logowania GAiT.',
            'Najbliższa służba innego użytkownika jest czytelniejsza na telefonie, a aktywna służba ma wyróżnienie kolorystyczne i pasek postępu.',
            'Dni z zaplanowanymi służbami są lepiej widoczne w kalendarzu; mobilne karty służb mają jednolite tło.',
        ],
    ],
    [
        'version' => '1.1',
        'date' => '2026-11-06',
        'items' => [
            'Cała aplikacja dostała nowy, ciemny wygląd w kolorach Graficon (granat, zieleń i jasny szary) oraz czcionkę Montserrat; poprawiono czytelność przycisków i kolory wykresów kołowych w statystykach.',
            'Na stronie głównej pod powitaniem pojawia się pasek z aktualnie trwającą służbą (z postępem i czasem do końca); przycisk „Szczegóły” otwiera okno z danymi służby. Gdy żadna służba nie trwa, pasek jest ukryty.',
            'Nowe logo Graficon: poziome w pasku nawigacji (stałego rozmiaru także przy przewijaniu) oraz nowa ikona w karcie przeglądarki, na ekranie ładowania i po dodaniu aplikacji do ekranu głównego telefonu.',
            'Navbar i stopka wyróżniają się od tła, a navbar staje się bardziej przezroczysty podczas przewijania.',
            'Poprawiono polskie znaki na stronie „O Graficonie”.',
            'Zwiększono bezpieczeństwo i szybkość: czcionka jest hostowana lokalnie, a zewnętrzne biblioteki są weryfikowane sumami kontrolnymi.',
        ],
    ],
    [
        'version' => '1.08',
        'date' => '2026-11-05',
        'items' => [
            'Statystyki umożliwiają porównanie godzin oraz liczby dni pracujących i wolnych w dwóch wybranych miesiącach.',
            'W Ustawieniach dodano preferencje widoku kompaktowego oraz domyślnego miesiąca statystyk; wybory są zapamiętywane w przeglądarce.',
            'W grafiku dodano szybkie kopiowanie służby do formularza dodawania oraz podpowiedzi ostatnio używanych wartości w formularzach.',
            'Dodano zbiorczą zmianę firmy dla zaznaczonych służb; operacje zbiorcze obsługują do 500 wpisów i wymagają potwierdzenia.',
            'Poprawiono nawigację kalendarza — zmiana miesiąca lub tygodnia od razu odświeża widok.',
        ],
    ],
    [
        'version' => '1.07',
        'date' => '2026-11-04',
        'items' => [
            'Dodano podstronę „Projekt grafiku”, w której można zaplanować kolejny miesiąc: wybierać dni, godziny i firmę każdej służby oraz zapisać szkic w bazie danych; firmę wybiera się z listy firm dodanych w Ustawieniach, a służbę z gotowych typów (RA, RB, RC, RA/B, RB/C, RA/B/C, UW); do każdej służby można dopisać uwagi, np. szczególne życzenia; zapisany projekt widać też w kalendarzu w „Grafik” (ukośne paski i znacznik ✎), z przełącznikiem „Pokaż projekt grafiku”.',
            'Projekt grafiku porównuje zaplanowane godziny z normą w każdej firmie z Ustawień — dla umowy o pracę wynika ona z nominału godzin miesiąca (dni robocze bez świąt × 8 godz.) i wymiaru etatu; dla umowy zlecenie pokazywana jest suma godzin.',
            'Projekt grafiku ostrzega o nakładających się służbach i dostępny jest przyciskiem w podstronie Grafik.',
        ],
    ],
    [
        'version' => '1.06',
        'date' => '2026-11-03',
        'items' => [
            'Poprawiono eksport miesięcznego grafiku do PDF, aby uwzględniał wszystkie służby i poprawnie rozmieszczał je na stronach.',
            'Dodano możliwość rejestrowania służb serwisowych autobusów wodorowych dla osób zatrudnionych w firmie Wróbel.',
            'W Ustawieniach można podać stawki wynagrodzenia dla firm; dla Wróbla stawka jest liczona za wóz, a dla pozostałych firm za godzinę.',
            'Statystyki pokazują przewidywane kwoty miesięczne i ogólne w osobnych tabelach, zachowując wykresy godzin według firm.',
            'Dopracowano obsługę mobilną: większe pola i przyciski dotykowe, wygodniejsze przewijanie tabel oraz zwarty kalendarz z oznaczeniem świąt.',
            'Na telefonach nadchodzące i zakończone służby w Grafiku oraz najbliższe służby na stronie głównej wyświetlają się jako czytelne karty.',
            'Kalendarz w Grafiku można przełączać przyciskami między widokiem miesiąca i tygodnia.',
            'Informacja o liczbie pojazdów jest pokazywana tylko przy służbach, które ją mają — zwykłe służby są dzięki temu czytelniejsze.',
            'Numer pojazdu wpisany w uwagach do służby z przedrostkiem „#” (np. #1234) jest uwzględniany w statystykach prowadzonych pojazdów.',
            'Formularz dodawania służby zawiera pole uwag, a przy polach uwag pojawiła się podpowiedź o zapisie numeru pojazdu z „#”.',
            'Powiadomienia o udanych synchronizacjach na stronie głównej są zwinięte do jednego podsumowania; błędy i ostrzeżenia pozostają widoczne od razu.',
            'Podstrona „O Graficonie” zawiera makiety interfejsu odwzorowujące rzeczywiste widoki i funkcje aplikacji.',
        ],
    ],
    [
        'version' => '1.05',
        'date' => '2026-10-22',
        'items' => [
            'Dodano wykresy kołowe w Statystykach przedstawiające podział godzin ze służb według firm — ogółem oraz dla wybranego miesiąca, wraz z tabelami szczegółów.',
            'Tabela prowadzonych wozów w Statystykach jest teraz przewijana, dzięki czemu strona jest krótsza i czytelniejsza.',
            'Tabele godzin według firm w Statystykach pokazują teraz sumę godzin na dole.',
            'Import GAiT zapisuje godzinę ostatniej aktualizacji służb, widoczną w grafiku i szczegółach służby.',
            'Służby GAiT, które zniknęły z podziałów, są oznaczane na czerwono w grafiku wraz z alertem o nieaktualnej służbie.',
            'Baza pojazdów ZTM i historia służb Cristalbus są synchronizowane automatycznie przy rozpoczęciu sesji użytkownika, a nie przy wejściu na podstronę Baza pojazdów.',
            'Podczas logowania wyświetlany jest ekran ładowania z informacją o trwającej synchronizacji danych.',
            'W Ustawieniach można dodać firmy zatrudnienia wraz z rodzajem umowy (zlecenie / o pracę) i wymiarem etatu.',
            'Przy umowie o pracę można wybrać własny wymiar etatu spoza standardowych ułamków, wpisując go jako ułamek (np. 1/16).',
            'W Dodaj służbę pole „Firma" pozwala wybrać firmę z listy zdefiniowanej w Ustawieniach.',
        ],
    ],
    [
        'version' => '1.04',
        'date' => '2026-09-23',
        'items' => [
            'Dodano filtrowanie zakończonych służb po miesiącu oraz opcję wyświetlania wszystkich danych.',
            'Dodano spersonalizowane powitanie zalogowanego użytkownika na stronie głównej.',
            'Przywrócono klasyczny ciemny motyw i ujednolicono kolory interfejsu z paletą logo Graficonu.',
            'Dodano osobne powiadomienia o synchronizacji służb i komunikatów GAiT.',
            'Poprawiono import GAiT w środowiskach bez rozszerzenia cURL PHP przez dodanie fallbacku Windows curl.exe.',
            'Poprawiono rozpoznawanie służb GAiT dla polskich nagłówków, zmiennej struktury tabeli i różnych formatów dat.',
            'Dodano awaryjne rozpoznawanie tabeli GAiT dla środowisk bez rozszerzenia DOM w PHP.',
            'Dodano czytelne rozpoznawanie błędów HTTP serwisu GAiT podczas importu.',
            'Usunięto powielone komunikaty GAiT z listy wyświetlanej użytkownikom.',
            'Dodano odnośnik do oficjalnej strony ZTM oraz wystylizowano odnośniki do komunikatów GAiT.',
            'Przeniesiono kalendarz na górę podstrony Grafik i dodano żółte oznaczenia sobót.',
            'Dodano otwieranie szczegółów wszystkich służb z wybranego dnia w kalendarzu.',
            'Dodano ekran ładowania oraz dopasowano jego wygląd do stylistyki Graficonu.',
            'Dodano publiczną podstronę promującą aplikację Graficon z przeglądem jej funkcji.',
            'Dodano możliwość wpisania i zmiany własnego adresu e-mail w Ustawieniach.',
            'Dodano bazę autobusów ZTM z filtrowaniem po operatorze i wyszukiwaniem numeru taborowego.',
            'Dodano synchronizację autobusów wyłącznie dla pojazdów typu „Autobus” oraz ochronę przed duplikatami w bazie.',
            'Dodano historię ostatnich służb pojazdów z serwisu Cristalbus, zapisywaną lokalnie w bazie danych.',
            'Dodano szczegółowy modal pojazdu ze zdjęciem, typem fotela, domyślnym użytkownikiem i historią służb.',
            'Dodano zdjęcia pojazdów z bezpieczną walidacją formatu i rozmiaru pliku.',
            'Dodano uwagi pojazdów z autorem, datą wpisania oraz możliwością oznaczenia uwagi jako rozwiązanej.',
            'Rozwiązane uwagi pojazdów wyróżniają się zielonym tłem, a nierozwiązane uwagi domyślnego pojazdu są widoczne na stronie głównej.',
            'Dodano wybór pojazdu domyślnego w Ustawieniach oraz sekcję jego uwag i dzisiejszych służb na stronie głównej.',
            'Dodano rozróżnienie fotela starego i nowego typu oraz kolorowy badge w szczegółach pojazdu.',
            'Dodano uwagi grafikowe importowane z podziałów GAiT, niezależne od uwag użytkownika.',
            'Uwaga grafikowa jest widoczna w grafiku, na stronie głównej i w szczegółach służby.',
            'Poprawiono parser podziałów GAiT, aby czas trwania służby nie był zapisywany jako uwaga grafikowa.',
            'Poprawiono wyznaczanie najbliższego dnia wolnego oraz przeniesiono tę statystykę do statystyk ogólnych.',
            'Dodano standardowy ekran ładowania bazy pojazdów z informacją o aktualnie wykonywanym etapie synchronizacji.',
            'Ulepszono układ modala pojazdu, tabelę bazy, przewijanie danych i responsywność interfejsu.',
        ],
    ],
    [
        'version' => '1.03',
        'date' => '2026-09-04',
        'items' => [
            'Poprawiono synchronizację GAiT, aby pomijała zakończone służby i uwzględniała służby aktualnie trwające.',
            'Odwrócono kolory różnic minut dla zmienionej godziny rozpoczęcia w zakończonych służbach: wcześniejsze rozpoczęcie jest zielone, a późniejsze czerwone.',
            'Changelog wyświetla teraz użytkownikowi wyłącznie wersje, których jeszcze nie widział.',
        ],
    ],
    [
        'version' => '1.02',
        'date' => '2026-09-03',
        'items' => [
            'Dodano statystyki dla bieżącego miesiąca na stronie głównej.',
            'Dodano nowy panel z liczbą służb na poszczególnych pojazdach dla zalogowanego użytkownika.',
            'Poprawiono import służb z podziałów GAiT w środowiskach poza localhost poprzez obsługę poprawnych ścieżek certyfikatów SSL.',
            'Usunięto błąd, który blokował wyświetlanie podstawowych statystyk przy pustych danych pojazdów.',
            'Dodano na stronie głównej panel z komunikatami ZTM pobieranymi z oficjalnego kanału RSS.',
            'Dodano przewijanie panelu komunikatów ZTM oraz wyświetlanie pełnej listy dostępnych komunikatów.',
            'Poprawiono pobieranie komunikatów ZTM w środowisku MAMP bez obsługi cURL i SSL w PHP.',
            'Poprawiono listę najbliższych służb, aby nie wyświetlała zakończonych służb.',
            'Zwiększono czytelność kalendarza grafiku na urządzeniach mobilnych.',
            'Oznaczono niedziele i święta czerwonym obramowaniem kafelków kalendarza oraz dodano nazwy świąt.',
            'Poprawiono wyświetlanie dzisiejszych służb rozpoczynających się później, także gdy kończą się następnego dnia.',
            'Poprawiono wyświetlanie najbliższych i aktualnie trwających udostępnionych służb innych użytkowników.',
            'Zapobiegnięto powielaniu tych samych komunikatów GAiT podczas importu przez różnych użytkowników.',
            'Dodano ekran ładowania wyświetlany podczas dłuższego ładowania strony.',
            'Ulepszono wygląd ekranu ładowania, dodając logo Graficon i dopracowaną animację.',
            'Usunięto powielony napis Graficon z ekranu ładowania i ujednolicono jego czcionkę z resztą strony.',
            'Powiększono logo na ekranie ładowania, zachowując jego proporcje.',
            'Dodano publiczną podstronę promującą aplikację Graficon wraz z linkami do logowania.',
            'Dodano przykładowe ekrany grafiku, statystyk i komunikatów na stronie promocyjnej.',
            'Dopasowano przykładowe ekrany na stronie promocyjnej do rzeczywistego ciemnego interfejsu Graficonu.',
            'Przebudowano podglądy promocyjne na wierne fragmenty widoków grafiku, statystyk i strony głównej.',
               'Podzielono rzeczywisty zrzut aplikacji na trzy czytelne kadry prezentujące służby, statystyki i uwagi grafiku.',
            'Dodano rzeczywisty zrzut zalogowanej strony głównej Graficonu na podstronie promocyjnej.',
                'Poprawiono kadrowanie screenów promocyjnych, usuwając paski przewijania i pustą zawartość.',
                'Przebudowano sekcję promocyjną na zestaw makiet strony głównej, grafiku, dodawania służb, statystyk i ustawień.',
                'Dodano możliwość wpisania i zmiany własnego adresu e-mail w Ustawieniach.',
                'Przeniesiono przycisk „O aplikacji” z głównej nawigacji do stopki strony głównej.',
                'Poprawiono wygląd i umiejscowienie przycisku „O aplikacji” w stopce.',
        ],
    ],
    [
        'version' => '1.01',
        'date' => '2026-08-29',
        'items' => [
            'Rejestracja wymaga teraz podania adresu e-mail oraz umożliwia reset zapomnianego hasła.',
            'Automatyczna synchronizacja grafiku z podziałami GAiT po zalogowaniu (z możliwością wyłączenia w Ustawieniach).',
            'Poprawiono odczyt tabeli podziałów GAiT, aby prawidłowo rozpoznawać wszystkie służby.',
            'Nowy monit na stronie głównej o zaimportowaniu danych, gdy grafik jest pusty.',
            'Dodane zostały komunikaty pobierane z podziałów GAiT (wymagana jest zgoda na automatyczną synchronizację).',
            'Poprawiono błędy z wyświetlaniem aktualnych służb w grafiku.',
            'Poprawione zostały mniejsze błędy zgłaszane podczas testów.',
        ],
    ],
];

try {
    $connection = databaseConnection();
    $userId = (int) $_SESSION['user_id'];

    // ═══════════════════════════════════════════════════════════════════════════════
    // GET: Pobierz historię changelogu dla użytkownika
    // ═══════════════════════════════════════════════════════════════════════════════
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        // Pobierz wersję changelogu którą użytkownik już obejrzał
        // WAŻNE: PDO::fetchColumn() zwraca FALSE dla NULL, dlatego sprawdzamy !==
        $statement = $connection->prepare(
            'SELECT changelog_version_seen FROM users WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $userId]);
        $seenVersion = $statement->fetchColumn() ?: null;  // Konwertuj FALSE → null

        // Filtruj historię: pokaż tylko wersje które użytkownik jeszcze nie widział
        // - Jeśli $seenVersion === null: użytkownik nigdy nie widział changelogu
        // - Jeśli $seenVersion === '': pusta wartość w bazie (compatibility)
        // - Jeśli (float) $entry['version'] > (float) $seenVersion: nowsza wersja
        $unseenHistory = array_values(array_filter(
            CHANGELOG_HISTORY,
            static fn (array $entry): bool => $entry['items'] !== []
                && ($seenVersion === null       // Nigdy nie widział
                    || $seenVersion === ''      // Pusta wartość w bazie (compat)
                    || (float) $entry['version'] > (float) $seenVersion)  // Nowsza wersja
        ));

        echo json_encode([
            'version' => CURRENT_APP_VERSION,
            'seen' => $seenVersion === CURRENT_APP_VERSION,  // Czy zobaczył bieżącą wersję?
            'history' => $unseenHistory,
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        exit;
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    // POST: Oznacz że użytkownik obejrzał changelog bieżącej wersji
    // ═══════════════════════════════════════════════════════════════════════════════
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Niedozwolona metoda.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Aktualizuj changelog_version_seen na bieżącą wersję
    $statement = $connection->prepare(
        'UPDATE users SET changelog_version_seen = :version WHERE id = :id'
    );
    $result = $statement->execute([
        'version' => CURRENT_APP_VERSION,
        'id' => $userId,
    ]);

    // Sprawdź czy update się powiódł
    if (!$result || $statement->rowCount() === 0) {
        http_response_code(400);
        echo json_encode(
            ['message' => 'Nie udało się oznaczyć changelogu jako obejrzanego.'],
            JSON_UNESCAPED_UNICODE
        );
        exit;
    }

    echo json_encode(['ok' => true], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
} catch (Throwable $exception) {
    http_response_code(500);
    echo json_encode(
        ['message' => 'Nie udało się obsłużyć changelogu: ' . $exception->getMessage()],
        JSON_UNESCAPED_UNICODE
    );
}
