(() => {
    const app = {
        page: 'home',
        calendarView: 'month',
        selectedDate: new Date(2026, 11, 16, 12),
        month: new Date(2026, 11, 1, 12),
        addMode: 'manual',
        messageTab: 'ztm',
        pendingConfirm: null,
        toastId: 0,
    };

    const services = [
        { date: '2026-12-16', name: 'Służba 402', line: '162', start: '07:12', end: '15:34', from: 'Dworzec Główny', to: 'Pętla Oliwa', duration: '8 h 22 min', company: 'GAiT' },
        { date: '2026-12-17', name: 'Służba 118', line: '127', start: '14:20', end: '22:05', from: 'Wrzeszcz PKP', to: 'Oliwa', duration: '7 h 45 min', company: 'GAiT' },
        { date: '2026-12-19', name: 'Służba 527', line: '162', start: '06:45', end: '14:30', from: 'Dworzec Główny', to: 'Przymorze', duration: '7 h 45 min', company: 'GAiT' },
        { date: '2026-12-21', name: 'Służba 214', line: '127', start: '08:00', end: '16:10', from: 'Wrzeszcz PKP', to: 'Dworzec Główny', duration: '8 h 10 min', company: 'GAiT' },
    ];

    const vehicles = [
        { code: '1234', model: 'Solaris Urbino 12', operator: 'GAiT', year: '2019', status: 'Przypisany', note: 'Kontrola drzwi po kursie.' },
        { code: '1235', model: 'Solaris Urbino 12', operator: 'GAiT', year: '2019', status: 'W bazie', note: 'Uzupełniono historię przeglądu.' },
        { code: '1450', model: 'Mercedes-Benz Citaro', operator: 'GAiT', year: '2021', status: 'W bazie', note: 'Brak nowych uwag.' },
        { code: '2310', model: 'Pesa Jazz Duo', operator: 'GAiT', year: '2017', status: 'W bazie', note: 'Zgłoszona wymiana oświetlenia.' },
    ];

    const pages = {
        home: 'Pulpit',
        schedule: 'Grafik',
        add: 'Dodaj służbę',
        project: 'Projekt grafiku',
        statistics: 'Statystyki',
        vehicles: 'Baza pojazdów',
        history: 'Historia służb',
        messages: 'Komunikaty',
        settings: 'Ustawienia',
        states: 'Popupy i alerty',
        login: 'Logowanie',
    };

    const content = document.getElementById('page-content');
    const dialog = document.getElementById('app-dialog');
    const dialogTitle = document.getElementById('dialog-title');
    const dialogContent = document.getElementById('dialog-content');
    const dialogFooter = document.getElementById('dialog-footer');
    const notificationPopover = document.getElementById('notification-popover');
    const notificationButton = document.getElementById('notification-button');
    const toastRegion = document.getElementById('toast-region');
    const mobileSheet = document.getElementById('mobile-more-sheet');
    const mobileBackdrop = document.getElementById('mobile-sheet-backdrop');
    const mobileMoreButton = document.getElementById('mobile-more-button');

    const pad = (value) => String(value).padStart(2, '0');
    const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const dateAtNoon = (year, month, day) => new Date(year, month, day, 12);
    const formatDate = (date, options) => new Intl.DateTimeFormat('pl-PL', options).format(date);
    const shiftForDate = (date) => services.find((service) => service.date === dateKey(date));
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[character]));

    const pageHeader = (title, description, actions = '') => `
        <header class="page-header">
            <div><span class="eyebrow">GRAFICON · PROTOTYP</span><h1>${title}</h1><p>${description}</p></div>
            ${actions ? `<div class="page-actions">${actions}</div>` : ''}
        </header>`;

    const statCard = (label, value, note = '') => `
        <article class="stat-card"><span class="stat-label">${label}</span><strong class="stat-value">${value}</strong>${note ? `<small class="stat-change">${note}</small>` : ''}</article>`;

    const renderHome = () => `
        ${pageHeader('Dzień dobry', 'Twój dzień pracy i najważniejsze informacje w jednym miejscu.', `
            <button class="button button-primary" type="button" data-page="add">＋ Dodaj służbę</button>
            <button class="button" type="button" data-action="changelog">Co nowego</button>`)}
        <section class="focus-card" aria-labelledby="home-focus-title">
            <div>
                <span class="eyebrow">CO MNIE CZEKA? · NAJBLIŻSZA SŁUŻBA</span>
                <h2 id="home-focus-title">Służba 402 <span class="tag is-success">Linia 162</span></h2>
                <p>Środa, 16 grudnia 2026 · GAiT</p>
                <div class="focus-route"><span>◷ 07:12–15:34</span><span>Dworzec Główny → Pętla Oliwa</span></div>
                <div class="button-row" style="margin-top:.75rem">
                    <button class="button button-primary" type="button" data-action="service-details">Szczegóły służby</button>
                    <button class="button" type="button" data-page="schedule">Otwórz grafik</button>
                </div>
            </div>
            <div class="focus-counter"><small>Do rozpoczęcia</small><strong>15 h 42 min</strong><small>przypomnienie: 60 min wcześniej</small></div>
        </section>
        <section class="stat-grid" aria-label="Podsumowanie">
            ${statCard('Godziny w grudniu', '124 h 30 min', 'w normie')}
            ${statCard('Służby w tym tygodniu', '4', '32 h 02 min')}
            ${statCard('Najbliższy dzień wolny', 'Piątek', '18 grudnia')}
            ${statCard('Synchronizacja GAiT', 'Gotowa', 'dzisiaj, 14:52')}
        </section>
        <div class="grid grid-2">
            <section class="panel">
                <div class="panel-heading"><div><h2>Najbliższe dni</h2><p>Plan tygodnia 15–21 grudnia</p></div><button class="button button-small" type="button" data-page="schedule">Pełny grafik →</button></div>
                <div class="mini-list">
                    ${services.map((service) => `<button class="mini-row" type="button" data-action="service-details"><span class="row-copy"><strong>${service.name} · linia ${service.line}</strong><small>${formatDate(dateAtNoon(...service.date.split('-').map(Number).map((part, index) => index === 1 ? part - 1 : part)), { weekday: 'long', day: 'numeric', month: 'long' })} · ${service.from}</small></span><span class="row-meta">${service.start}–${service.end}</span></button>`).join('')}
                </div>
            </section>
            <section class="panel">
                <div class="panel-heading"><div><h2>Ostatnie informacje</h2><p>Aktualizacje powiązane z Twoim kontem</p></div><span class="pill is-info">4 nowe</span></div>
                <div class="message-list">
                    <button class="message-row" type="button" data-action="vehicle-details"><span class="row-copy"><strong>Nowa uwaga do pojazdu 1234</strong><small>Kontrola drzwi po kursie · Jan K.</small></span><span class="row-meta">14:16</span></button>
                    <button class="message-row" type="button" data-page="messages"><span class="row-copy"><strong>Komunikat ZTM · linia 162</strong><small>Zmiana organizacji ruchu w centrum.</small></span><span class="row-meta">09:30</span></button>
                    <button class="message-row" type="button" data-action="show-reminder"><span class="row-copy"><strong>Przypomnienie o służbie</strong><small>Służba 402 · jutro o 07:12.</small></span><span class="row-meta">demo</span></button>
                </div>
            </section>
        </div>
        <div class="grid grid-2" style="margin-top:.75rem">
            <div class="alert-box is-warning"><span aria-hidden="true">!</span><div><strong>Uwaga do sprawdzenia</strong>Dodano nową notatkę do pojazdu 1234. Otwórz bazę, aby zobaczyć szczegóły.</div></div>
            <div class="alert-box is-success"><span aria-hidden="true">✓</span><div><strong>Dane są aktualne</strong>Ostatnia synchronizacja GAiT zakończyła się prawidłowo o 14:52.</div></div>
        </div>`;

    const renderSchedule = () => `
        ${pageHeader('Grafik', 'Służby, dni wolne i szczegóły wybranego dnia.', `
            <button class="button" type="button" data-action="export-calendar">Eksportuj PDF</button>
            <button class="button button-primary" type="button" data-page="add">＋ Dodaj służbę</button>`)}
        <section class="stat-grid" aria-label="Podsumowanie wybranego miesiąca">
            ${statCard('Służby w grudniu', '4', '32 h 02 min')}
            ${statCard('Dni bez służby', '27', 'wybrany miesiąc')}
            ${statCard('Konflikty', '1', 'do weryfikacji')}
            ${statCard('Projekt grafiku', 'Aktywny', 'do 31 grudnia')}
        </section>
        <section class="panel">
            <div class="calendar-toolbar">
                <div class="calendar-switch" role="group" aria-label="Widok kalendarza">
                    <button class="calendar-view-button is-active" type="button" data-view="month" aria-pressed="true">Miesiąc</button>
                    <button class="calendar-view-button" type="button" data-view="week" aria-pressed="false">Tydzień</button>
                    <button class="calendar-view-button" type="button" data-view="list" aria-pressed="false">Lista</button>
                </div>
                <div class="period-switch">
                    <button class="button button-small" type="button" data-action="previous-period" aria-label="Poprzedni okres">‹</button>
                    <h2 class="calendar-period-title" id="calendar-period-title">Grudzień 2026</h2>
                    <button class="button button-small" type="button" data-action="next-period" aria-label="Następny okres">›</button>
                    <button class="button button-small" type="button" data-action="calendar-today">Dziś</button>
                </div>
            </div>
            <div id="calendar-view-container"></div>
            <div class="day-detail-card" id="calendar-detail"></div>
        </section>
        <div class="grid grid-2" style="margin-top:.75rem">
            <div class="alert-box is-warning"><span aria-hidden="true">!</span><div><strong>Projekt grafiku nakłada się na służbę</strong>Sprawdź oznaczenie dnia 17 grudnia przed zatwierdzeniem projektu.</div></div>
            <div class="alert-box is-neutral"><span aria-hidden="true">i</span><div><strong>Legenda</strong>Kolor limonkowy oznacza zaplanowaną służbę. Dni wolne pozostają widoczne w kalendarzu.</div></div>
        </div>`;

    const renderAddService = () => `
        ${pageHeader('Dodaj służbę', 'Wpisz dane ręcznie albo przejdź do jednej z metod importu.', '<span class="pill is-info">Automatyczny szkic w tej karcie</span>')}
        <section class="panel">
            <div class="tabs" role="tablist" aria-label="Metoda dodawania służby">
                <button class="tab-button is-active" type="button" role="tab" aria-selected="true" data-add-mode="manual">Wpis ręczny</button>
                <button class="tab-button" type="button" role="tab" aria-selected="false" data-add-mode="pdf">Import PDF / zdjęcie</button>
                <button class="tab-button" type="button" role="tab" aria-selected="false" data-add-mode="csv">Import CSV</button>
                <button class="tab-button" type="button" role="tab" aria-selected="false" data-add-mode="wodory">Służba „Wodory”</button>
            </div>
            <div id="add-panel-manual" data-add-panel="manual">
                <div class="alert-box is-info"><span aria-hidden="true">i</span><div><strong>Podpowiedzi i szkic</strong>W podglądzie pokazujemy miejsce na automatyczny szkic, ostatnio użyte wartości i ostrzeżenia o nakładaniu. Dane nie są zapisywane.</div></div>
                <form class="section-stack" data-form="service" style="margin-top:.75rem">
                    <div class="form-grid">
                        <div class="form-field"><label for="service-date">Data *</label><input id="service-date" name="date" type="date" value="2026-12-17" required></div>
                        <div class="form-field"><label for="service-name">Nazwa służby *</label><input id="service-name" name="name" value="Służba dodatkowa" required></div>
                        <div class="form-field"><label for="service-start">Godzina rozpoczęcia *</label><input id="service-start" name="start" type="time" value="14:30" required></div>
                        <div class="form-field"><label for="service-end">Godzina zakończenia *</label><input id="service-end" name="end" type="time" value="20:30" required></div>
                        <div class="form-field"><label for="service-from">Miejsce rozpoczęcia *</label><input id="service-from" name="from" value="Wrzeszcz PKP" required></div>
                        <div class="form-field"><label for="service-to">Miejsce zakończenia *</label><input id="service-to" name="to" value="Dworzec Główny" required></div>
                        <div class="form-field"><label for="service-company">Firma *</label><select id="service-company" required><option>GAiT</option><option>Wróbel</option><option>Inna firma…</option></select></div>
                        <div class="form-field"><label for="service-vehicle">Numer taborowy / pojazd</label><input id="service-vehicle" placeholder="#1234"></div>
                        <div class="form-field is-wide"><label for="service-notes">Uwagi</label><textarea id="service-notes" placeholder="Opcjonalne informacje do służby"></textarea><span class="form-help">Identyfikator pojazdu można wpisać z prefiksem #, np. #1234.</span></div>
                    </div>
                    <div class="alert-box is-warning" role="status"><span aria-hidden="true">!</span><div><strong>Możliwe nakładanie służb</strong>17 grudnia masz już służbę 118 w godzinach 14:20–22:05. Przy zapisie pojawi się okno z prośbą o potwierdzenie.</div></div>
                    <div class="form-actions"><button class="button" type="button" data-page="schedule">Anuluj</button><button class="button button-primary" type="submit">Zapisz służbę</button></div>
                </form>
            </div>
            <div id="add-panel-pdf" data-add-panel="pdf" hidden>
                <div class="alert-box is-neutral"><span aria-hidden="true">i</span><div><strong>Import z grafiku</strong>Wybierz PDF albo zdjęcie. Właściwa aplikacja pokaże rozpoznane pozycje i pozwoli potwierdzić import.</div></div>
                <div class="form-field" style="margin-top:.75rem"><label for="pdf-import-file">Plik PDF lub zdjęcie</label><input id="pdf-import-file" type="file" accept=".pdf,image/*" data-import-file="PDF / zdjęcie"><span class="form-help">Podgląd demonstracyjny nie wysyła pliku na serwer.</span></div>
                <button class="button button-primary" type="button" data-action="demo-import" style="margin-top:.7rem">Pokaż podgląd rozpoznanej służby</button>
            </div>
            <div id="add-panel-csv" data-add-panel="csv" hidden>
                <div class="alert-box is-neutral"><span aria-hidden="true">i</span><div><strong>Import z pliku CSV</strong>Przed zatwierdzeniem użytkownik widzi podsumowanie, liczbę poprawnych wierszy i ostrzeżenia o błędach.</div></div>
                <div class="form-field" style="margin-top:.75rem"><label for="csv-import-file">Plik CSV</label><input id="csv-import-file" type="file" accept=".csv,text/csv" data-import-file="CSV"><span class="form-help">Przykładowy format: data, służba, godzina od/do, miejsca i firma.</span></div>
                <button class="button button-primary" type="button" data-action="demo-import" style="margin-top:.7rem">Pokaż podsumowanie importu</button>
            </div>
            <div id="add-panel-wodory" data-add-panel="wodory" hidden>
                <div class="alert-box is-info"><span aria-hidden="true">i</span><div><strong>Służba serwisowa autobusów wodorowych</strong>Specjalny formularz firmy Wróbel z datą, godziną i liczbą pojazdów.</div></div>
                <form class="form-grid" data-form="wodory" style="margin-top:.75rem">
                    <div class="form-field"><label for="wodory-date">Data *</label><input id="wodory-date" type="date" value="2026-12-22" required></div>
                    <div class="form-field"><label for="wodory-time">Godzina rozpoczęcia *</label><input id="wodory-time" type="time" value="06:00" required></div>
                    <div class="form-field"><label for="wodory-count">Liczba pojazdów *</label><input id="wodory-count" type="number" min="1" value="3" required></div>
                    <div class="form-actions"><button class="button button-primary" type="submit">Dodaj służbę „Wodory”</button></div>
                </form>
            </div>
        </section>`;

    const renderProject = () => `
        ${pageHeader('Projekt grafiku', 'Zaplanuj służby, sprawdź konflikty i porównaj plan z rzeczywistym grafikiem.', '<button class="button button-primary" type="button" data-action="publish-project">Zatwierdź projekt</button>')}
        <section class="stat-grid">
            ${statCard('Zaplanowane dni', '18', 'do końca miesiąca')}
            ${statCard('Służby w projekcie', '12', '4 firmy')}
            ${statCard('Nakładanie', '1', 'wymaga sprawdzenia')}
            ${statCard('Norma godzin', '168 h', 'GAiT')}
        </section>
        <div class="alert-box is-warning" role="alert"><span aria-hidden="true">!</span><div><strong>Wykryto nakładające się służby</strong>Planowany wpis 17 grudnia nachodzi na służbę 118. Szczegóły i akcje można sprawdzić w podsumowaniu dnia.</div></div>
        <section class="panel" style="margin-top:.75rem">
            <div class="panel-heading"><div><h2>Plan na grudzień</h2><p>Kliknij dzień, aby zobaczyć wpisy i konflikty.</p></div><button class="button button-small" type="button" data-action="project-day">Otwórz 17 grudnia</button></div>
            <div class="calendar-grid">
                ${['Pon','Wt','Śr','Czw','Pt','Sob','Nd'].map((day) => `<span class="calendar-weekday">${day}</span>`).join('')}
                ${Array.from({ length: 35 }, (_, index) => {
                    const offset = (new Date(2026, 11, 1).getDay() + 6) % 7;
                    const day = index - offset + 1;
                    const visibleDay = day >= 1 && day <= 31;
                    const hasProject = [2, 4, 7, 9, 12, 14, 17, 19, 21, 23, 26, 28, 30].includes(day);
                    return visibleDay
                        ? `<button class="calendar-day${day === 17 ? ' is-selected' : ''}" type="button" data-action="project-day"><span class="calendar-day-number">${day}</span>${hasProject ? `<span class="calendar-event${day === 17 ? ' is-off' : ''}">${day === 17 ? 'Konflikt' : 'Projekt'}</span>` : '<span class="calendar-event is-off">Wolne</span>'}</button>`
                        : '<span class="calendar-day is-outside" aria-hidden="true"></span>';
                }).join('')}
            </div>
        </section>
        <section class="panel" style="margin-top:.75rem">
            <div class="panel-heading"><div><h2>Nadchodzące wpisy projektu</h2><p>Dane demonstracyjne do przeglądu.</p></div><button class="button button-small" type="button" data-action="discard-project">Odrzuć projekt</button></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Data</th><th>Służba</th><th>Firma</th><th>Godziny</th><th>Status</th><th>Akcja</th></tr></thead><tbody>
                <tr><td>16.12.2026</td><td>402 · linia 162</td><td>GAiT</td><td>07:12–15:34</td><td><span class="pill is-success">Plan</span></td><td><button class="button button-small" type="button" data-action="project-day">Szczegóły</button></td></tr>
                <tr><td>17.12.2026</td><td>118 · linia 127</td><td>GAiT</td><td>14:20–22:05</td><td><span class="pill is-warning">Konflikt</span></td><td><button class="button button-small" type="button" data-action="project-day">Sprawdź</button></td></tr>
                <tr><td>19.12.2026</td><td>527 · linia 162</td><td>GAiT</td><td>06:45–14:30</td><td><span class="pill is-success">Plan</span></td><td><button class="button button-small" type="button" data-action="project-day">Szczegóły</button></td></tr>
            </tbody></table></div>
        </section>`;

    const renderStatistics = () => `
        ${pageHeader('Statystyki', 'Godziny, dni pracujące i szacowane kwoty dla wybranego miesiąca.', '<button class="button" type="button" data-action="export-csv">Eksportuj CSV</button>')}
        <div class="filter-row" style="margin-bottom:.75rem"><div class="form-field"><label for="statistics-month">Miesiąc</label><input id="statistics-month" class="filter-input" type="month" value="2026-12"></div><span class="pill is-info">Kwoty są szacunkowe</span></div>
        <section class="stat-grid" aria-label="Podsumowanie miesiąca">
            ${statCard('Godziny pracy', '124 h 30 min', '+6 h 20 min m/m')}
            ${statCard('Dni pracujące', '16', 'zapisane służby')}
            ${statCard('Dni wolne', '15', 'w grudniu')}
            ${statCard('Szacowana kwota', '6 225 zł', 'stawki z ustawień')}
        </section>
        <div class="grid grid-2">
            <section class="panel"><div class="panel-heading"><div><h2>Trend z 6 miesięcy</h2><p>Godziny pracy i szacowane kwoty.</p></div></div>
                <div class="chart-bars" role="img" aria-label="Wykres godzin pracy od lipca do grudnia">
                    ${[['LIP',58],['SIE',68],['WRZ',49],['PAŹ',77],['LIS',63],['GRU',88]].map(([label, height]) => `<div class="chart-bar-group"><span class="chart-bar" style="height:${height}%"></span><small>${label}</small></div>`).join('')}
                </div>
            </section>
            <section class="panel"><div class="panel-heading"><div><h2>Porównanie miesięcy</h2><p>Grudzień względem listopada.</p></div><span class="pill is-success">+5,4%</span></div>
                <div class="mini-list">
                    <div class="mini-row"><span class="row-copy"><strong>Godziny</strong><small>Listopad: 118 h 10 min</small></span><span class="row-meta">124 h 30 min</span></div>
                    <div class="mini-row"><span class="row-copy"><strong>Dni pracujące</strong><small>Listopad: 15 dni</small></span><span class="row-meta">16 dni</span></div>
                    <div class="mini-row"><span class="row-copy"><strong>Szacowana kwota</strong><small>Stawki z ustawień</small></span><span class="row-meta">6 225 zł</span></div>
                </div>
            </section>
        </div>
        <section class="panel" style="margin-top:.75rem"><div class="panel-heading"><div><h2>Firmy i pojazdy</h2><p>Zestawienie stawek i czasu pracy.</p></div></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Firma</th><th>Godziny</th><th>Służby</th><th>Szacowana kwota</th></tr></thead><tbody>
                <tr><td>GAiT</td><td>96 h 20 min</td><td>12</td><td>4 816 zł</td></tr>
                <tr><td>Wróbel</td><td>28 h 10 min</td><td>4</td><td>1 409 zł</td></tr>
            </tbody></table></div>
        </section>`;

    const renderVehicles = () => `
        ${pageHeader('Baza pojazdów', 'Autobusy z oficjalnej bazy pojazdów ZTM w Gdańsku.', '<button class="button" type="button" data-action="sync-vehicles">↻ Synchronizuj z ZTM</button>')}
        <div class="alert-box is-success" style="margin-bottom:.75rem"><span aria-hidden="true">✓</span><div><strong>Synchronizacja pojazdów zakończona</strong>Ostatnia aktualizacja: dzisiaj, 14:52 · 4 pojazdy na tej stronie.</div></div>
        <section class="panel"><div class="panel-heading"><div><h2>Pojazdy</h2><p>Wyszukaj numer taborowy, operatora, markę lub model.</p></div><span class="pill">4 wyniki</span></div>
            <div class="filter-row" style="margin-bottom:.7rem"><input class="filter-input" style="max-width:320px" type="search" placeholder="Szukaj pojazdów…" data-filter="vehicles"><select class="filter-input" style="max-width:180px" aria-label="Operator"><option>Wszyscy operatorzy</option><option>GAiT</option></select></div>
            <div class="vehicle-grid" id="vehicle-grid">
                ${vehicles.map((vehicle) => `<article class="vehicle-card" data-searchable="vehicles" data-search-text="${vehicle.code} ${vehicle.model} ${vehicle.operator} ${vehicle.year}"><span class="vehicle-glyph" aria-hidden="true">▰</span><span class="vehicle-card-copy"><strong>Pojazd ${vehicle.code}</strong><small>${vehicle.model} · ${vehicle.year} · ${vehicle.operator}</small></span><button class="button button-small" type="button" data-action="vehicle-details" data-vehicle="${vehicle.code}">Szczegóły</button></article>`).join('')}
            </div>
        </section>
        <section class="panel" style="margin-top:.75rem"><div class="panel-heading"><div><h2>Najnowsze wpisy</h2><p>Uwagi i informacje przypisane do pojazdów.</p></div><button class="button button-small" type="button" data-action="new-vehicle-note">＋ Dodaj uwagę</button></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Pojazd</th><th>Wpis</th><th>Autor</th><th>Data</th></tr></thead><tbody>
                <tr><td>1234</td><td>Kontrola drzwi po kursie.</td><td>Jan K.</td><td>dzisiaj, 14:16</td></tr>
                <tr><td>1235</td><td>Uzupełniono historię przeglądu.</td><td>Anna M.</td><td>dzisiaj, 11:42</td></tr>
                <tr><td>2310</td><td>Zgłoszona wymiana oświetlenia.</td><td>Marek P.</td><td>14.12.2026</td></tr>
            </tbody></table></div>
        </section>`;

    const renderHistory = () => `
        ${pageHeader('Historia służb', 'Zakończone służby, wyszukiwanie i filtrowanie archiwum.', '<button class="button" type="button" data-action="export-history">Eksportuj historię</button>')}
        <section class="stat-grid">
            ${statCard('Zakończone w grudniu', '16', 'ostatnia: dzisiaj')}
            ${statCard('Łączny czas', '124 h 30 min', 'w tym miesiącu')}
            ${statCard('Do sprawdzenia', '2', 'uwagi grafikowe')}
            ${statCard('Archiwum', '238', 'wszystkie służby')}
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Zakończone służby</h2><p>Wybierz wpis, aby zobaczyć szczegóły lub przywrócić go do grafiku.</p></div><button class="button button-danger button-small" type="button" data-action="clear-history">Usuń zaznaczone</button></div>
            <div class="filter-row" style="margin-bottom:.65rem"><input class="filter-input" style="max-width:330px" type="search" placeholder="Data, nazwa, miejsce, firma…" data-filter="history"><select class="filter-input" style="max-width:170px"><option>Ten miesiąc</option><option>Wszystkie</option></select><span class="pill is-info">16 wyników</span></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th><input type="checkbox" aria-label="Zaznacz wszystkie"></th><th>Data</th><th>Służba</th><th>Godziny</th><th>Miejsca</th><th>Firma</th><th>Akcja</th></tr></thead><tbody>
                <tr data-searchable="history" data-search-text="15 grudnia służba 218 centrum gaiT"><td><input type="checkbox" aria-label="Zaznacz służbę 218"></td><td>15.12.2026</td><td>Służba 218 · linia 162</td><td>06:40–14:48</td><td>Dworzec → Oliwa</td><td>GAiT</td><td><button class="button button-small" type="button" data-action="service-details">Szczegóły</button> <button class="button button-small" type="button" data-action="restore-service">Przywróć</button></td></tr>
                <tr data-searchable="history" data-search-text="14 grudnia służba 390 wrzeszcz gaiT"><td><input type="checkbox" aria-label="Zaznacz służbę 390"></td><td>14.12.2026</td><td>Służba 390 · linia 127</td><td>14:15–22:00</td><td>Wrzeszcz → Oliwa</td><td>GAiT</td><td><button class="button button-small" type="button" data-action="service-details">Szczegóły</button> <button class="button button-small" type="button" data-action="restore-service">Przywróć</button></td></tr>
                <tr data-searchable="history" data-search-text="12 grudnia służba 514 wrobel przerwa"><td><input type="checkbox" aria-label="Zaznacz służbę 514"></td><td>12.12.2026</td><td>Służba 514 · praca serwisowa</td><td>07:00–13:20</td><td>Warsztat → baza</td><td>Wróbel</td><td><button class="button button-small" type="button" data-action="service-details">Szczegóły</button> <button class="button button-small" type="button" data-action="restore-service">Przywróć</button></td></tr>
            </tbody></table></div>
        </section>`;

    const renderMessages = () => `
        ${pageHeader('Komunikaty', 'Wiadomości przewoźnika GAiT i Zarządu Transportu Miejskiego.', '<button class="button" type="button" data-action="refresh-messages">↻ Odśwież</button>')}
        <div class="tabs" role="tablist" aria-label="Źródło komunikatów">
            <button class="tab-button${app.messageTab === 'ztm' ? ' is-active' : ''}" type="button" role="tab" aria-selected="${app.messageTab === 'ztm'}" data-message-tab="ztm">ZTM Gdańsk</button>
            <button class="tab-button${app.messageTab === 'gait' ? ' is-active' : ''}" type="button" role="tab" aria-selected="${app.messageTab === 'gait'}" data-message-tab="gait">GAiT</button>
        </div>
        <div class="alert-box is-info" style="margin-bottom:.7rem"><span aria-hidden="true">i</span><div><strong>Automatyczne odświeżanie</strong>Komunikaty są pobierane z wybranego źródła. W tym prototypie widzisz przykładowe wpisy, bez synchronizacji.</div></div>
        <div class="section-stack" id="message-list">
            ${app.messageTab === 'ztm' ? `
                <article class="message-card"><span class="message-icon">◉</span><div><h3>Zmiana organizacji ruchu w centrum</h3><p>W związku z pracami drogowymi mogą wystąpić opóźnienia na liniach 162 i 127. Obowiązuje do 18 grudnia.</p><time>15.12.2026 · 09:30</time></div><span class="pill is-warning message-source">ZTM</span></article>
                <article class="message-card"><span class="message-icon">◉</span><div><h3>Przystanek tymczasowy — Oliwa</h3><p>Przystanek końcowy został przesunięty o około 80 metrów. Prosimy zwrócić uwagę na oznakowanie.</p><time>14.12.2026 · 16:05</time></div><span class="pill is-info message-source">ZTM</span></article>
                <article class="message-card"><span class="message-icon">◉</span><div><h3>Brak nowych komunikatów alarmowych</h3><p>Nie ma aktywnych pilnych ostrzeżeń dla Twoich linii.</p><time>stan bieżący</time></div><span class="pill is-success message-source">OK</span></article>` : `
                <article class="message-card"><span class="message-icon">◉</span><div><h3>Grafik pracy — aktualizacja</h3><p>Udostępniono korektę planu na drugą połowę grudnia. Sprawdź najbliższe służby.</p><time>15.12.2026 · 13:15</time></div><span class="pill is-info message-source">GAiT</span></article>
                <article class="message-card"><span class="message-icon">◉</span><div><h3>Przypomnienie o dokumentach</h3><p>Przed rozpoczęciem służby sprawdź ważność dokumentów pojazdu.</p><time>12.12.2026 · 08:00</time></div><span class="pill is-warning message-source">GAiT</span></article>`}
        </div>`;

    const renderSettings = () => `
        ${pageHeader('Ustawienia użytkownika', 'Zarządzaj kontem, prywatnością, firmami i preferencjami aplikacji.')}
        <form class="section-stack" data-form="settings">
            <section class="panel">
                <div class="settings-section"><div><h2>Dane konta</h2><p>Informacje profilu i zmiana hasła.</p></div>
                    <div class="form-grid">
                        <div class="form-field"><label for="profile-first">Imię</label><input id="profile-first" value="Demo"></div>
                        <div class="form-field"><label for="profile-last">Nazwisko</label><input id="profile-last" value="Użytkownik"></div>
                        <div class="form-field"><label for="profile-login">Login</label><input id="profile-login" value="konto.demo"></div>
                        <div class="form-field"><label for="profile-email">Adres e-mail</label><input id="profile-email" type="email" value="demo@example.test"></div>
                    </div>
                </div>
                <div class="settings-section"><div><h2>Prywatność i pojazd</h2><p>Kontroluj udostępnianie służb i pojazd domyślny.</p></div>
                    <label class="form-check-row"><input type="checkbox" checked> Udostępniaj moje najbliższe służby innym użytkownikom</label>
                    <div class="form-field"><label for="default-vehicle">Pojazd domyślny</label><select id="default-vehicle"><option>1234 · Solaris Urbino 12</option><option>Brak domyślnego pojazdu</option></select></div>
                </div>
                <div class="settings-section"><div><h2>Firmy zatrudniające</h2><p>Stawki i rodzaj umowy wpływają na szacunki w statystykach.</p></div>
                    <div class="mini-row"><span class="row-copy"><strong>GAiT · Gdańsk</strong><small>Umowa o pracę · stawka godzinowa</small></span><button class="button button-small" type="button" data-action="edit-employment">Edytuj</button></div>
                    <button class="button button-small" type="button" data-action="add-employment">＋ Dodaj firmę</button>
                </div>
                <div class="settings-section"><div><h2>Synchronizacja z GAiT</h2><p>Automatyczne pobieranie grafiku przy logowaniu.</p></div>
                    <label class="form-check-row"><input type="checkbox" checked> Zapisuj dane logowania GAiT</label>
                    <label class="form-check-row"><input type="checkbox" checked> Synchronizuj grafik automatycznie przy logowaniu</label>
                </div>
                <div class="form-actions"><button class="button" type="button" data-action="discard-settings">Odrzuć zmiany</button><button class="button button-primary" type="submit">Zapisz ustawienia</button></div>
            </section>
            <section class="panel">
                <div class="settings-section"><div><h2>Preferencje aplikacji</h2><p>Ustawienia wyglądu i zachowania w tej przeglądarce.</p></div>
                    <div class="form-grid">
                        <div class="form-field"><label for="density-setting">Gęstość widoku</label><select id="density-setting"><option>Standardowa</option><option>Kompaktowa</option></select></div>
                        <div class="form-field"><label for="default-statistics">Domyślny miesiąc statystyk</label><select id="default-statistics"><option>Bieżący miesiąc</option><option>Poprzedni miesiąc</option></select></div>
                    </div>
                    <label class="form-check-row"><input type="checkbox" checked> Ciemny motyw</label>
                </div>
                <div class="settings-section"><div><h2>Przypomnienia o służbach</h2><p>Toast pojawia się, gdy Graficon jest otwarty. Web Push wymaga osobnej zgody urządzenia.</p></div>
                    <div class="form-grid">
                        <div class="form-field"><label for="reminder-lead">Wyprzedzenie</label><select id="reminder-lead"><option>15 minut</option><option>30 minut</option><option selected>60 minut</option><option>2 godziny</option></select></div>
                        <div class="form-field"><label>Powiadomienie</label><label class="form-check-row"><input type="checkbox" checked> Pokazuj przypomnienie w otwartej aplikacji</label></div>
                    </div>
                    <div class="button-row"><button class="button button-small" type="button" data-action="enable-push">Włącz Web Push na tym urządzeniu</button><button class="button button-small" type="button" data-action="show-reminder">Wyświetl testowe przypomnienie</button></div>
                </div>
            </section>
        </form>`;

    const renderStates = () => `
        ${pageHeader('Popupy i alerty', 'Galeria interakcji prototypu. Każdy przycisk otwiera przykładowy stan.')}
        <section class="panel" style="margin-bottom:.75rem"><div class="panel-heading"><div><h2>Powiadomienia i stany inline</h2><p>Typy komunikatów używane w formularzach, synchronizacji i systemie przypomnień.</p></div></div>
            <div class="grid grid-2">
                <div class="alert-box is-success"><span aria-hidden="true">✓</span><div><strong>Sukces</strong>Dane zostały zaktualizowane.</div></div>
                <div class="alert-box is-info"><span aria-hidden="true">i</span><div><strong>Informacja</strong>Automatyczny szkic zapisuje się w tej karcie.</div></div>
                <div class="alert-box is-warning"><span aria-hidden="true">!</span><div><strong>Ostrzeżenie</strong>Wykryto możliwe nakładanie służb.</div></div>
                <div class="alert-box is-error"><span aria-hidden="true">×</span><div><strong>Błąd</strong>Synchronizacja jest chwilowo niedostępna.</div></div>
            </div>
        </section>
        <section class="panel" style="margin-bottom:.75rem"><div class="panel-heading"><div><h2>Stany danych</h2><p>Przykłady ładowania, pustej listy i chwilowej niedostępności.</p></div></div>
            <div class="grid grid-3">
                <div class="alert-box is-info" role="status"><span aria-hidden="true">◌</span><div><strong>Ładowanie</strong>Pobieramy aktualne dane grafiku…</div></div>
                <div class="empty-state"><strong>Brak wyników</strong><p>Nie znaleziono wpisów dla wybranych filtrów.</p></div>
                <div class="alert-box is-error" role="alert"><span aria-hidden="true">×</span><div><strong>Brak połączenia</strong>Nie udało się odświeżyć danych. Spróbuj ponownie.</div></div>
            </div>
        </section>
        <section class="panel" style="margin-bottom:.75rem"><div class="panel-heading"><div><h2>Toasty</h2><p>Krótki komunikat w rogu ekranu; przypomnienie o służbie znika po 15 sekundach.</p></div></div>
            <div class="button-row">
                <button class="button" type="button" data-action="show-toast" data-type="success">Toast sukcesu</button>
                <button class="button" type="button" data-action="show-toast" data-type="info">Toast informacji</button>
                <button class="button" type="button" data-action="show-toast" data-type="warning">Toast ostrzegawczy</button>
                <button class="button" type="button" data-action="show-toast" data-type="error">Toast błędu</button>
                <button class="button button-primary" type="button" data-action="show-reminder">Przypomnienie o służbie</button>
            </div>
        </section>
        <section class="panel" style="margin-bottom:.75rem"><div class="panel-heading"><div><h2>Okna dialogowe</h2><p>Szczegóły, potwierdzenia, changelog oraz podgląd importu.</p></div></div>
            <div class="button-row">
                <button class="button" type="button" data-action="service-details">Szczegóły służby</button>
                <button class="button" type="button" data-action="vehicle-details" data-vehicle="1234">Szczegóły pojazdu</button>
                <button class="button" type="button" data-action="project-day">Dzień projektu</button>
                <button class="button" type="button" data-action="changelog">Co nowego</button>
                <button class="button button-danger" type="button" data-action="confirm-delete">Potwierdzenie usunięcia</button>
                <button class="button" type="button" data-action="demo-import">Podsumowanie importu</button>
            </div>
        </section>
        <section class="panel"><div class="panel-heading"><div><h2>Menu i powiadomienia</h2><p>Elementy wysuwane z nagłówka i mobilnej nawigacji.</p></div></div>
            <div class="button-row">
                <button class="button" type="button" data-action="open-notifications">Otwórz centrum powiadomień</button>
                <button class="button" type="button" data-action="open-mobile-sheet">Mobilne menu „Więcej”</button>
                <button class="button" type="button" data-action="mark-read">Oznacz powiadomienia jako przeczytane</button>
            </div>
            <div class="grid grid-2" style="margin-top:.75rem">
                <div class="alert-box is-warning"><span aria-hidden="true">!</span><div><strong>Niezapisane zmiany</strong>Opuszczenie formularza może spowodować utratę zmian; pokazujemy okno potwierdzenia.</div></div>
                <div class="alert-box is-info"><span aria-hidden="true">i</span><div><strong>Brak danych / ładowanie</strong>Właściwe ekrany mają osobne stany: ładowanie, brak wyników i chwilowa niedostępność.</div></div>
            </div>
            <button class="button button-danger" type="button" data-action="confirm-unsaved" style="margin-top:.65rem">Pokaż potwierdzenie niezapisanych zmian</button>
        </section>`;

    const renderLogin = () => `
        <div class="login-wrap"><section class="panel login-panel">
            <div class="login-brand"><img src="../assets/logo-nowe/logo-poziome.png" alt="Graficon"></div>
            <span class="eyebrow">PODGLĄD LOGOWANIA</span><h1>Zaloguj się</h1><p>Ten ekran nie łączy się z kontem i nie weryfikuje hasła.</p>
            <form class="section-stack" data-form="login">
                <div class="form-field"><label for="login-name">Login</label><input id="login-name" autocomplete="username" value="konto.demo" required></div>
                <div class="form-field"><label for="login-password">Hasło</label><input id="login-password" type="password" placeholder="Hasło demonstracyjne" autocomplete="current-password" required></div>
                <label class="form-check-row"><input type="checkbox"> Zapamiętaj mnie</label>
                <button class="button button-primary" type="submit">Zaloguj się w podglądzie</button>
                <button class="text-button" type="button" data-action="forgot-password">Nie pamiętasz hasła?</button>
            </form>
        </section></div>`;

    const renderPage = (page) => {
        const renderers = {
            home: renderHome,
            schedule: renderSchedule,
            add: renderAddService,
            project: renderProject,
            statistics: renderStatistics,
            vehicles: renderVehicles,
            history: renderHistory,
            messages: renderMessages,
            settings: renderSettings,
            states: renderStates,
            login: renderLogin,
        };
        content.innerHTML = (renderers[page] || renderHome)();
        document.getElementById('breadcrumb-current').textContent = pages[page] || pages.home;
        document.querySelectorAll('.nav-link[data-page]').forEach((button) => {
            button.classList.toggle('is-active', button.dataset.page === page);
        });
        document.querySelectorAll('.mobile-nav-link[data-page]').forEach((button) => {
            button.classList.toggle('is-active', button.dataset.page === page);
        });
        if (page === 'schedule') renderCalendar();
        closeNotifications();
    };

    const setPage = (page) => {
        if (!pages[page]) return;
        app.page = page;
        renderPage(page);
        closeMobileSheet();
        content.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const renderCalendar = () => {
        const container = document.getElementById('calendar-view-container');
        const title = document.getElementById('calendar-period-title');
        if (!container || !title) return;
        const weekDays = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd'];

        document.querySelectorAll('[data-view]').forEach((button) => {
            const active = button.dataset.view === app.calendarView;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });

        const renderDay = (date, outside = false) => {
            const key = dateKey(date);
            const shift = shiftForDate(date);
            const classes = [
                'calendar-day',
                outside ? 'is-outside' : '',
                key === dateKey(app.selectedDate) ? 'is-selected' : '',
                key === dateKey(new Date(2026, 11, 15, 12)) ? 'is-today' : '',
            ].filter(Boolean).join(' ');
            const event = shift
                ? `<span class="calendar-event">${shift.name} · ${shift.start}</span>`
                : outside ? '' : '<span class="calendar-event is-off">Wolne</span>';
            return `<button class="${classes}" type="button" data-date="${key}" aria-pressed="${key === dateKey(app.selectedDate)}" aria-label="${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${shift ? `, ${shift.name}, ${shift.start}` : ', dzień wolny'}"><span class="calendar-day-number">${date.getDate()}</span>${event}</button>`;
        };

        if (app.calendarView === 'list') {
            const year = app.month.getFullYear();
            const month = app.month.getMonth();
            const days = new Date(year, month + 1, 0).getDate();
            title.textContent = formatDate(app.month, { month: 'long', year: 'numeric' });
            container.innerHTML = `<div class="calendar-list">${Array.from({ length: days }, (_, index) => {
                const date = dateAtNoon(year, month, index + 1);
                const shift = shiftForDate(date);
                const active = dateKey(date) === dateKey(app.selectedDate);
                return `<button class="calendar-list-row${active ? ' is-selected' : ''}" type="button" data-date="${dateKey(date)}" aria-pressed="${active}"><span>${formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><strong>${shift ? `${shift.name} · linia ${shift.line}` : 'Dzień wolny'}</strong><small>${shift ? `${shift.from} → ${shift.to}` : 'Brak zaplanowanej służby'}</small><b>${shift ? shift.start : '—'}</b></button>`;
            }).join('')}</div>`;
        } else {
            let dates;
            if (app.calendarView === 'week') {
                const start = dateAtNoon(app.selectedDate.getFullYear(), app.selectedDate.getMonth(), app.selectedDate.getDate());
                start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
                dates = Array.from({ length: 7 }, (_, index) => {
                    const date = new Date(start);
                    date.setDate(start.getDate() + index);
                    return date;
                });
                const end = dates[6];
                title.textContent = `${formatDate(dates[0], { day: 'numeric', month: 'short' })} – ${formatDate(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
            } else {
                const first = new Date(app.month.getFullYear(), app.month.getMonth(), 1, 12);
                const start = new Date(first);
                start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
                dates = Array.from({ length: 42 }, (_, index) => {
                    const date = new Date(start);
                    date.setDate(start.getDate() + index);
                    return date;
                });
                title.textContent = formatDate(app.month, { month: 'long', year: 'numeric' });
            }
            container.innerHTML = `<div class="calendar-grid">${weekDays.map((day) => `<span class="calendar-weekday">${day}</span>`).join('')}${dates.map((date) => renderDay(date, app.calendarView === 'month' && date.getMonth() !== app.month.getMonth())).join('')}</div>`;
        }

        const detail = document.getElementById('calendar-detail');
        const selectedShift = shiftForDate(app.selectedDate);
        detail.innerHTML = selectedShift
            ? `<span class="eyebrow">WYBRANY DZIEŃ</span><h3>${formatDate(app.selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })} · ${selectedShift.name}</h3><p>${selectedShift.start}–${selectedShift.end} · ${selectedShift.from} → ${selectedShift.to} · ${selectedShift.company}</p><div class="inline-actions" style="margin-top:.55rem"><button class="button button-small" type="button" data-action="service-details">Pełne szczegóły</button><button class="button button-small" type="button" data-page="add">Dodaj służbę</button></div>`
            : `<span class="eyebrow">WYBRANY DZIEŃ</span><h3>${formatDate(app.selectedDate, { weekday: 'long', day: 'numeric', month: 'long' })} · Dzień wolny</h3><p>Nie ma zaplanowanej służby na ten dzień.</p>`;
    };

    const openDialog = (title, body, buttons = [{ label: 'Zamknij', className: 'button', value: 'cancel' }], eyebrow = 'GRAFICON') => {
        dialogTitle.textContent = title;
        dialogContent.innerHTML = body;
        dialogFooter.innerHTML = buttons.map((button) => `<button class="button ${button.className || ''}" type="button" data-dialog-action="${button.action || ''}">${button.label}</button>`).join('');
        document.getElementById('dialog-eyebrow').textContent = eyebrow;
        dialog.showModal();
    };

    const openConfirmation = (title, message, confirmLabel, onConfirm, confirmClass = 'button-danger') => {
        app.pendingConfirm = onConfirm;
        openDialog(title, `<p>${message}</p><p class="form-help">To działanie jest demonstracyjne. Żadne dane nie zostaną usunięte z aplikacji.</p>`, [
            { label: 'Anuluj', className: 'button', action: 'cancel-confirm' },
            { label: confirmLabel, className: `button ${confirmClass}`, action: 'confirm' },
        ], 'POTWIERDŹ DZIAŁANIE');
    };

    const showToast = (type, title, message, duration = 5500) => {
        const id = `toast-${++app.toastId}`;
        const icons = { success: '✓', info: 'i', warning: '!', error: '×' };
        const toast = document.createElement('article');
        toast.className = `toast is-${type}`;
        toast.id = id;
        toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
        toast.innerHTML = `<span class="toast-icon" aria-hidden="true">${icons[type] || 'i'}</span><span><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></span><button class="toast-close" type="button" data-dismiss-toast="${id}" aria-label="Zamknij komunikat">×</button>`;
        toastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), duration);
    };

    const showReminder = () => showToast('warning', 'Zbliża się Twoja służba', 'Służba 402 · jutro, 16 grudnia o 07:12. Otwórz grafik, aby sprawdzić szczegóły.', 15000);

    const showServiceDetails = () => openDialog('Szczegóły służby · 402', `
        <div class="grid grid-2">
            <div><span class="eyebrow">DATA</span><p>Środa, 16 grudnia 2026</p></div>
            <div><span class="eyebrow">FIRMA</span><p>GAiT</p></div>
            <div><span class="eyebrow">GODZINY</span><p>07:12–15:34 · 8 h 22 min</p></div>
            <div><span class="eyebrow">LINIA</span><p>162</p></div>
            <div><span class="eyebrow">ROZPOCZĘCIE</span><p>Dworzec Główny</p></div>
            <div><span class="eyebrow">ZAKOŃCZENIE</span><p>Pętla Oliwa</p></div>
        </div><h3>Uwagi</h3><p>Zmiana standardowa · przykład demonstracyjny.</p>`, [
        { label: 'Zamknij', className: 'button', action: 'close-dialog' },
        { label: 'Edytuj służbę', className: 'button button-primary', action: 'edit-service' },
    ], 'GRAFIK');

    const showVehicleDetails = (code = '1234') => {
        const vehicle = vehicles.find((entry) => entry.code === code) || vehicles[0];
        openDialog(`Pojazd ${vehicle.code} · szczegóły`, `
            <div class="grid grid-2">
                <div><span class="eyebrow">OPERATOR</span><p>${vehicle.operator}</p></div>
                <div><span class="eyebrow">STATUS</span><p>${vehicle.status}</p></div>
                <div><span class="eyebrow">MARKA I MODEL</span><p>${vehicle.model}</p></div>
                <div><span class="eyebrow">ROK PRODUKCJI</span><p>${vehicle.year}</p></div>
            </div>
            <h3>Ostatnie służby</h3><p>15.12 · służba 218 · 06:40–14:48</p><p>12.12 · służba 514 · 07:00–13:20</p>
            <h3>Uwagi do pojazdu</h3><div class="alert-box is-info"><span aria-hidden="true">i</span><div>${escapeHtml(vehicle.note)}</div></div>
            <div class="form-field" style="margin-top:.7rem"><label for="vehicle-note-input">Dodaj uwagę</label><textarea id="vehicle-note-input" placeholder="Wpisz krótką notatkę"></textarea></div>`, [
            { label: 'Zamknij', className: 'button', action: 'close-dialog' },
            { label: 'Zapisz uwagę', className: 'button button-primary', action: 'save-vehicle-note' },
        ], 'BAZA POJAZDÓW');
    };

    const showChangelog = () => openDialog('Co nowego w Graficon', `
        <article class="settings-section"><div><span class="eyebrow">WERSJA 1.6 · 15.12.2026</span><h3>Więcej kontroli nad grafikiem</h3></div><ul><li>Usprawnienia kalendarza i podglądu służb.</li><li>Powiadomienia o uwagach do pojazdów.</li><li>Rozszerzone statystyki pracy i synchronizacji.</li></ul></article>
        <article class="settings-section"><div><span class="eyebrow">WERSJA 1.5</span><h3>Ulepszenia mobilne</h3></div><p>Nowa nawigacja mobilna i poprawione formularze.</p></article>`, [
        { label: 'Zamknij', className: 'button button-primary', action: 'close-dialog' },
    ], 'INFORMACJE O WYDANIU');

    const showProjectDay = () => openDialog('Projekt grafiku · 17 grudnia', `
        <div class="alert-box is-warning"><span aria-hidden="true">!</span><div><strong>Możliwe nakładanie</strong>Projektowany wpis nachodzi na służbę 118 (14:20–22:05).</div></div>
        <h3>Wpisy tego dnia</h3><p><strong>Służba 118 · linia 127</strong><br>Wrzeszcz PKP → Oliwa · GAiT</p><p><strong>Projektowana służba dodatkowa</strong><br>14:30–20:30 · wymaga potwierdzenia</p>`, [
        { label: 'Zamknij', className: 'button', action: 'close-dialog' },
        { label: 'Pokaż grafik', className: 'button button-primary', action: 'go-schedule' },
    ], 'PLANOWANIE');

    const openNotifications = () => {
        notificationPopover.hidden = false;
        notificationButton.setAttribute('aria-expanded', 'true');
    };

    const closeNotifications = () => {
        notificationPopover.hidden = true;
        notificationButton.setAttribute('aria-expanded', 'false');
    };

    const openMobileSheet = () => {
        mobileBackdrop.hidden = false;
        mobileSheet.hidden = false;
        mobileBackdrop.classList.add('is-open');
        mobileSheet.classList.add('is-open');
        mobileMoreButton.setAttribute('aria-expanded', 'true');
    };

    const closeMobileSheet = () => {
        mobileBackdrop.hidden = true;
        mobileSheet.hidden = true;
        mobileBackdrop.classList.remove('is-open');
        mobileSheet.classList.remove('is-open');
        mobileMoreButton.setAttribute('aria-expanded', 'false');
    };

    const showImportPreview = () => openDialog('Podsumowanie importu', `
        <div class="alert-box is-success"><span aria-hidden="true">✓</span><div><strong>Plik gotowy do podglądu</strong>Rozpoznano 3 służby demonstracyjne. Nie wykryto błędów formatu.</div></div>
        <h3>Przykładowe pozycje</h3><p>16.12 · służba 402 · 07:12–15:34 · GAiT</p><p>17.12 · służba 118 · 14:20–22:05 · GAiT</p><p>19.12 · służba 527 · 06:45–14:30 · GAiT</p>
        <p class="form-help">Właściwa aplikacja pozwala sprawdzić wykryte wiersze przed importem. Mockup nie odczytuje ani nie wysyła pliku.</p>`, [
        { label: 'Anuluj', className: 'button', action: 'close-dialog' },
        { label: 'Importuj przykładowe pozycje', className: 'button button-primary', action: 'confirm-import' },
    ], 'IMPORT');

    const handleAction = (button) => {
        const action = button.dataset.action;
        if (action === 'service-details') return showServiceDetails();
        if (action === 'vehicle-details') return showVehicleDetails(button.dataset.vehicle || '1234');
        if (action === 'project-day') return showProjectDay();
        if (action === 'changelog') return showChangelog();
        if (action === 'show-reminder') return showReminder();
        if (action === 'open-notifications') return openNotifications();
        if (action === 'open-mobile-sheet') return openMobileSheet();
        if (action === 'close-mobile-sheet') return closeMobileSheet();
        if (action === 'mark-read') {
            document.getElementById('notification-count').hidden = true;
            document.getElementById('notification-count').textContent = '0';
            notificationButton.setAttribute('aria-label', 'Powiadomienia i komunikaty: brak nowych');
            showToast('success', 'Powiadomienia oznaczone', 'Wszystkie przykładowe powiadomienia oznaczono jako przeczytane.');
            return;
        }
        if (action === 'show-toast') {
            const type = button.dataset.type || 'info';
            const toastCopy = {
                success: ['Zapisano pomyślnie', 'Zmiany zostały przyjęte w demonstracji.'],
                info: ['Informacja', 'To jest przykładowy komunikat systemowy.'],
                warning: ['Wymaga uwagi', 'Sprawdź dane przed przejściem dalej.'],
                error: ['Wystąpił błąd', 'Nie udało się wykonać demonstracyjnej operacji.'],
            }[type];
            showToast(type, toastCopy[0], toastCopy[1]);
            return;
        }
        if (action === 'confirm-delete' || action === 'clear-history') {
            return openConfirmation('Usunąć zaznaczone służby?', 'Wybrane wpisy zostaną usunięte z widoku historii.', 'Usuń zaznaczone', () => showToast('success', 'Operacja demonstracyjna', 'Wpisy nie zostały usunięte z żadnej bazy.'));
        }
        if (action === 'confirm-unsaved') {
            return openConfirmation('Odrzucić niezapisane zmiany?', 'Wprowadzone zmiany formularza nie zostały zapisane. Czy na pewno chcesz opuścić ekran?', 'Odrzuć zmiany', () => showToast('info', 'Zmiany odrzucone', 'To potwierdzenie nie opuszcza bieżącego ekranu.'));
        }
        if (action === 'discard-project') {
            return openConfirmation('Odrzucić projekt grafiku?', 'Niezapisane zmiany w projekcie zostaną odrzucone.', 'Odrzuć projekt', () => showToast('info', 'Projekt odrzucony', 'Zmiana widoczna wyłącznie w podglądzie.'));
        }
        if (action === 'publish-project') {
            return openConfirmation('Zatwierdzić projekt grafiku?', 'Sprawdź konflikty przed przekazaniem projektu do rzeczywistego grafiku.', 'Zatwierdź', () => showToast('success', 'Projekt gotowy', 'Nie wysłano zmian do produkcyjnego grafiku.'), 'button-primary');
        }
        if (action === 'restore-service') return openConfirmation('Przywrócić służbę?', 'Służba wróciłaby do bieżącego grafiku.', 'Przywróć', () => showToast('success', 'Służba przywrócona w podglądzie', 'Dane produkcyjne pozostają bez zmian.'), 'button-primary');
        if (action === 'logout') {
            return openConfirmation('Wylogować się?', 'Zakończyć demonstracyjną sesję prototypu?', 'Wyloguj', () => {
                setPage('login');
                showToast('info', 'Tryb demonstracyjny', 'Nie zakończono prawdziwej sesji konta.');
            }, 'button-danger');
        }
        if (action === 'account-menu') {
            return openDialog('Konto demonstracyjne', '<p>Użytkownik demo · konto testowe</p><p>Ten prototyp nie korzysta z danych użytkownika ani z prawdziwej sesji.</p>', [
                { label: 'Ustawienia', className: 'button', action: 'go-settings' },
                { label: 'Wyloguj', className: 'button button-danger', action: 'ask-logout' },
            ], 'KONTO');
        }
        if (action === 'ask-logout') {
            dialog.close();
            return handleAction({ dataset: { action: 'logout' } });
        }
        if (action === 'forgot-password') {
            return openDialog('Reset hasła', '<p>Podaj adres e-mail powiązany z kontem. W prototypie wiadomość nie zostanie wysłana.</p><div class="form-field"><label for="reset-email">Adres e-mail</label><input id="reset-email" type="email" value="demo@example.test"></div>', [
                { label: 'Anuluj', className: 'button', action: 'close-dialog' },
                { label: 'Wyślij link', className: 'button button-primary', action: 'reset-password' },
            ], 'POMOC Z LOGOWANIEM');
        }
        if (action === 'reset-password') {
            dialog.close();
            return showToast('info', 'Link resetujący — symulacja', 'W prawdziwej aplikacji otrzymasz wiadomość e-mail.');
        }
        if (action === 'demo-import') return showImportPreview();
        if (action === 'confirm-import') {
            dialog.close();
            return showToast('success', 'Import zakończony — symulacja', 'Przykładowe wpisy nie zostały zapisane w bazie.');
        }
        if (action === 'save-vehicle-note' || action === 'new-vehicle-note') {
            if (action === 'save-vehicle-note') dialog.close();
            return showToast('success', 'Uwaga dodana — podgląd', 'Nowa notatka nie została wysłana ani zapisana.');
        }
        if (action === 'enable-push') return showToast('info', 'Web Push niedostępny w mockupie', 'Prototyp nie prosi o zgodę przeglądarki ani nie rejestruje urządzenia.');
        if (action === 'edit-employment' || action === 'add-employment') return showToast('info', 'Firmy zatrudniające', 'Formularz edycji jest pokazany w rzeczywistych ustawieniach aplikacji.');
        if (action === 'discard-settings') return openConfirmation('Odrzucić zmiany?', 'Niezapisane zmiany ustawień zostaną porzucone.', 'Odrzuć', () => {
            setPage('settings');
            showToast('info', 'Zmiany odrzucone', 'Ustawienia pozostawiono bez zmian.');
        });
        if (action === 'sync-vehicles' || action === 'refresh-messages') return showToast('success', 'Synchronizacja zakończona', 'To tylko przykładowy stan — żadne dane nie zostały pobrane.');
        if (action === 'export-csv' || action === 'export-history' || action === 'export-calendar') return showToast('info', 'Eksport — podgląd', 'W pełnej aplikacji zostałby przygotowany plik do pobrania.');
        if (action === 'go-schedule') {
            dialog.close();
            return setPage('schedule');
        }
        if (action === 'go-settings') {
            dialog.close();
            return setPage('settings');
        }
        if (action === 'edit-service') {
            dialog.close();
            return setPage('add');
        }
    };

    document.addEventListener('click', (event) => {
        const pageButton = event.target.closest('[data-page]');
        if (pageButton) {
            event.preventDefault();
            setPage(pageButton.dataset.page);
            return;
        }

        const actionButton = event.target.closest('[data-action]');
        if (actionButton) {
            handleAction(actionButton);
            return;
        }

        const dateButton = event.target.closest('[data-date]');
        if (dateButton && app.page === 'schedule') {
            const [year, month, day] = dateButton.dataset.date.split('-').map(Number);
            app.selectedDate = dateAtNoon(year, month - 1, day);
            app.month = new Date(year, month - 1, 1, 12);
            renderCalendar();
            return;
        }

        const viewButton = event.target.closest('[data-view]');
        if (viewButton && app.page === 'schedule') {
            app.calendarView = viewButton.dataset.view;
            renderCalendar();
            return;
        }

        const addModeButton = event.target.closest('[data-add-mode]');
        if (addModeButton) {
            app.addMode = addModeButton.dataset.addMode;
            document.querySelectorAll('[data-add-mode]').forEach((button) => {
                const active = button.dataset.addMode === app.addMode;
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-selected', String(active));
            });
            document.querySelectorAll('[data-add-panel]').forEach((panel) => {
                panel.hidden = panel.dataset.addPanel !== app.addMode;
            });
            return;
        }

        const messageTab = event.target.closest('[data-message-tab]');
        if (messageTab) {
            app.messageTab = messageTab.dataset.messageTab;
            setPage('messages');
            return;
        }

        const dialogAction = event.target.closest('[data-dialog-action]');
        if (dialogAction) {
            const action = dialogAction.dataset.dialogAction;
            if (action === 'confirm') {
                const callback = app.pendingConfirm;
                app.pendingConfirm = null;
                dialog.close();
                if (callback) callback();
            } else if (action === 'cancel-confirm' || action === 'close-dialog') {
                app.pendingConfirm = null;
                dialog.close();
            } else {
                handleAction({ dataset: { action } });
            }
            return;
        }

        const dismissButton = event.target.closest('[data-dismiss-toast]');
        if (dismissButton) {
            document.getElementById(dismissButton.dataset.dismissToast)?.remove();
            return;
        }

        if (event.target.closest('#notification-button')) {
            if (notificationPopover.hidden) openNotifications();
            else closeNotifications();
            return;
        }

        if (!event.target.closest('#notification-popover')) closeNotifications();
    });

    document.getElementById('mobile-menu-button').addEventListener('click', openMobileSheet);
    mobileMoreButton.addEventListener('click', openMobileSheet);
    mobileBackdrop.addEventListener('click', closeMobileSheet);
    document.getElementById('theme-button').addEventListener('click', () => {
        document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeNotifications();
            closeMobileSheet();
        }
    });

    document.addEventListener('click', (event) => {
        if (event.target.closest('[data-action="previous-period"]') && app.page === 'schedule') {
            if (app.calendarView === 'week') app.selectedDate.setDate(app.selectedDate.getDate() - 7);
            else app.month.setMonth(app.month.getMonth() - 1);
            if (app.calendarView !== 'week') app.selectedDate = dateAtNoon(app.month.getFullYear(), app.month.getMonth(), 1);
            renderCalendar();
        }
        if (event.target.closest('[data-action="next-period"]') && app.page === 'schedule') {
            if (app.calendarView === 'week') app.selectedDate.setDate(app.selectedDate.getDate() + 7);
            else app.month.setMonth(app.month.getMonth() + 1);
            if (app.calendarView !== 'week') app.selectedDate = dateAtNoon(app.month.getFullYear(), app.month.getMonth(), 1);
            renderCalendar();
        }
        if (event.target.closest('[data-action="calendar-today"]') && app.page === 'schedule') {
            app.selectedDate = new Date(2026, 11, 15, 12);
            app.month = new Date(2026, 11, 1, 12);
            renderCalendar();
        }
    });

    document.addEventListener('input', (event) => {
        const filter = event.target.closest('[data-filter]');
        if (!filter) return;
        const query = filter.value.trim().toLocaleLowerCase('pl-PL');
        const kind = filter.dataset.filter;
        document.querySelectorAll(`[data-searchable="${kind}"]`).forEach((item) => {
            item.hidden = !item.dataset.searchText.toLocaleLowerCase('pl-PL').includes(query);
        });
    });

    document.addEventListener('change', (event) => {
        const fileInput = event.target.closest('[data-import-file]');
        if (fileInput && fileInput.files.length) {
            openDialog('Plik gotowy do podglądu', `<div class="alert-box is-info"><span aria-hidden="true">i</span><div><strong>${escapeHtml(fileInput.files[0].name)}</strong>Wybrano plik ${escapeHtml(fileInput.dataset.importFile)}. Plik pozostaje lokalnie w przeglądarce i nie jest wysyłany.</div></div>`, [
                { label: 'Zamknij', className: 'button', action: 'close-dialog' },
                { label: 'Pokaż przykładowe rozpoznanie', className: 'button button-primary', action: 'confirm-import' },
            ], 'IMPORT PLIKU');
        }
    });

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        event.preventDefault();
        if (!form.reportValidity()) return;

        if (form.dataset.form === 'service') {
            const serviceDate = form.querySelector('[name="date"]').value;
            if (serviceDate === '2026-12-17') {
                return openConfirmation('Wykryto możliwe nakładanie', '17 grudnia masz już zaplanowaną służbę 118. Czy mimo to dodać wpis demonstracyjny?', 'Dodaj mimo to', () => showToast('success', 'Służba dodana — podgląd', 'Dane pozostają wyłącznie w tej demonstracji.'), 'button-primary');
            }
            return showToast('success', 'Służba dodana — podgląd', 'Wpis nie został zapisany na koncie ani w bazie.');
        }
        if (form.dataset.form === 'wodory') return showToast('success', 'Służba „Wodory” — podgląd', 'Nie zapisano danych poza tym ekranem.');
        if (form.dataset.form === 'settings') return showToast('success', 'Ustawienia zapisane — podgląd', 'Zmiany mają charakter demonstracyjny i nie zostały utrwalone.');
        if (form.dataset.form === 'login') {
            setPage('home');
            showToast('info', 'Zalogowano do podglądu', 'To nie jest prawdziwa sesja Graficon.');
        }
    });

    renderPage(app.page);
})();
