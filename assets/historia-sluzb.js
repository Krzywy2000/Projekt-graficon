(() => {
    const body = document.getElementById('history-body');
    const monthInput = document.getElementById('history-month');
    const allInput = document.getElementById('history-all');
    const searchInput = document.getElementById('history-search');
    const sortSelect = document.getElementById('history-sort');
    const resultsCount = document.getElementById('history-results-count');
    const pageInfo = document.getElementById('history-page-info');
    const previousButton = document.getElementById('history-prev');
    const nextButton = document.getElementById('history-next');
    const pageSize = 15;
    let services = [];
    let page = 1;

    const formatTime = (value) => value ? String(value).slice(0, 5) : '-';
    const formatDate = (value) => {
        const parts = String(value || '').slice(0, 10).split('-');
        if (parts.length !== 3) return value || '-';
        const date = new Date(`${parts.join('-')}T12:00:00`);
        const formatted = `${parts[2]}.${parts[1]}.${parts[0]}`;
        if (Number.isNaN(date.getTime())) return formatted;
        const weekday = date.toLocaleDateString('pl-PL', { weekday: 'long' });
        return `${formatted} (${weekday})`;
    };
    const duration = (service) => {
        const start = String(service.godzina_rozpoczecia || '').slice(0, 5);
        const end = String(service.godzina_zakoczenia || '').slice(0, 5);
        if (!start || !end) return '-';
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);
        let minutes = ((endH * 60 + endM) - (startH * 60 + startM));
        if (minutes < 0) minutes += 1440;
        return `${Math.floor(minutes / 60)}h ${minutes % 60 ? `${minutes % 60}m` : ''}`.trim();
    };

    const getFiltered = () => {
        const month = monthInput.value;
        const search = searchInput.value.trim().toLocaleLowerCase('pl-PL');
        let filtered = services.filter((service) => (
            (allInput.checked || !month || String(service.Data).slice(0, 7) === month)
            && (!search || [
                service.Data,
                service.nazwa_sluzby,
                service.miejsce_rozpoczecia,
                service.miejsce_zakonczenia,
                service.firma,
            ].join(' ').toLocaleLowerCase('pl-PL').includes(search))
        ));
        const sort = sortSelect.value;
        if (sort === 'date-asc') filtered.sort((a, b) => String(a.Data).localeCompare(String(b.Data)));
        else if (sort === 'name') filtered.sort((a, b) => String(a.nazwa_sluzby).localeCompare(String(b.nazwa_sluzby), 'pl'));
        else if (sort === 'company') filtered.sort((a, b) => String(a.firma).localeCompare(String(b.firma), 'pl'));
        else filtered.sort((a, b) => String(b.Data).localeCompare(String(a.Data)) || String(b.godzina_rozpoczecia).localeCompare(String(a.godzina_rozpoczecia)));
        return filtered;
    };

    const render = () => {
        const filtered = getFiltered();
        resultsCount.textContent = `Wyniki: ${filtered.length} ${filtered.length === 1 ? 'służba' : 'służb'}`;
        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        page = Math.min(page, totalPages);
        body.replaceChildren();
        if (filtered.length === 0) {
            body.innerHTML = '<div class="text-body-secondary py-4">Brak zakończonych służb pasujących do kryteriów.</div>';
        } else {
            filtered.slice((page - 1) * pageSize, page * pageSize).forEach((service) => {
                const card = document.createElement('article');
                card.className = 'history-service-card';
                const date = document.createElement('div');
                date.className = 'history-service-date';
                date.textContent = formatDate(service.Data);
                const name = document.createElement('div');
                name.className = 'history-service-name';
                name.textContent = service.nazwa_sluzby || '-';
                const times = document.createElement('div');
                times.className = 'history-service-meta';
                times.textContent = `${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)} · ${duration(service)}`;
                const location = document.createElement('div');
                location.className = 'history-service-meta';
                location.textContent = `${service.miejsce_rozpoczecia || '-'} → ${service.miejsce_zakonczenia || '-'}`;
                const company = document.createElement('div');
                company.className = 'history-service-meta';
                company.textContent = service.firma || '-';
                const actions = document.createElement('div');
                actions.className = 'history-service-actions';
                if (service.id) {
                    const edit = document.createElement('a');
                    edit.className = 'btn btn-sm btn-outline-light';
                    edit.href = `edytuj-sluzbe.html?id=${encodeURIComponent(service.id)}`;
                    edit.textContent = 'Edytuj';
                    actions.appendChild(edit);
                }
                card.append(date, name, times, location, company, actions);
                body.appendChild(card);
            });
        }
        pageInfo.textContent = `Strona ${page} z ${totalPages}`;
        previousButton.disabled = page <= 1;
        nextButton.disabled = page >= totalPages;
    };

    const load = () => {
        window.graficonDataState.showPanelLoading(body, 'Ładowanie zakończonych służb...');
        fetch(`../api/przeszle-sluzby.php?timestamp=${Date.now()}`)
            .then((response) => {
                if (response.status === 401) {
                    window.location.href = 'logowanie.html';
                    throw new Error('Wymagane logowanie.');
                }
                if (!response.ok) throw new Error('Nie udało się pobrać historii służb.');
                return response.json();
            })
            .then((data) => {
                services = Array.isArray(data) ? data : [];
                window.graficonDataState.setBusy(body, false);
                render();
            })
            .catch(() => {
                window.graficonDataState.showPanelError(body, 'Nie udało się pobrać historii służb.', load);
            });
    };

    const now = new Date();
    monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    [monthInput, allInput, searchInput, sortSelect].forEach((control) => {
        control.addEventListener(control === searchInput ? 'input' : 'change', () => {
            page = 1;
            render();
        });
    });
    previousButton.addEventListener('click', () => { page--; render(); });
    nextButton.addEventListener('click', () => { page++; render(); });
    load();
})();
