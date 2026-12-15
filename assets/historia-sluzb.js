(() => {
    const body = document.getElementById('history-body');
    const monthInput = document.getElementById('history-month');
    const allInput = document.getElementById('history-all');
    const searchInput = document.getElementById('history-search');
    const sortSelect = document.getElementById('history-sort');
    const resultsCount = document.getElementById('history-results-count');
    const activeFilters = document.getElementById('history-active-filters');
    const clearFiltersButton = document.getElementById('history-clear-filters');
    const message = document.getElementById('history-message');
    const pageInfo = document.getElementById('history-page-info');
    const previousButton = document.getElementById('history-prev');
    const nextButton = document.getElementById('history-next');
    const pageSize = 15;
    let services = [];
    let page = 1;

    const showMessage = (type, text) => {
        message.className = `alert alert-${type}`;
        message.textContent = text;
    };

    const deleteService = async (service, button) => {
        button.disabled = true;
        try {
            const confirmed = await window.graficonConfirm({
                title: 'Usuwanie służby',
                message: 'Usunąć tę służbę? Zniknie także ze statystyk. Tej czynności nie można cofnąć.',
                confirmText: 'Usuń służbę',
                confirmClass: 'btn-danger',
            });
            if (!confirmed) return;

            const data = new URLSearchParams({
                id: service.id,
                csrf_token: await window.graficonGetCsrfToken(),
            });
            const response = await fetch('../api/usun-sluzbe.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: data,
            });
            if (response.status === 401) {
                window.location.href = 'logowanie.html';
                return;
            }
            if (!response.ok) throw new Error('Nie udało się usunąć służby.');
            const result = await response.json();
            if (result.deleted !== 1) throw new Error('Nie potwierdzono usunięcia służby.');

            services = services.filter((item) => String(item.id) !== String(service.id));
            render();
            showMessage('success', 'Służba została usunięta.');
        } catch (error) {
            console.error('Nie udało się usunąć służby.', error);
            showMessage('danger', 'Nie udało się usunąć służby. Spróbuj ponownie.');
        } finally {
            button.disabled = false;
        }
    };

    const formatTime = (value) => value ? String(value).slice(0, 5) : '-';
    const formatServiceCount = (count) => {
        const lastDigit = count % 10;
        const lastTwoDigits = count % 100;
        if (count === 1) return `${count} służba`;
        if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
            return `${count} służby`;
        }
        return `${count} służb`;
    };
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

    const renderActiveFilters = () => {
        const search = searchInput.value.trim();
        const hasMonthFilter = !allInput.checked && Boolean(monthInput.value);
        const filterLabels = [];
        if (allInput.checked || !monthInput.value) {
            filterLabels.push('Zakres: wszystkie miesiące');
        } else {
            const monthDate = new Date(`${monthInput.value}-01T12:00:00`);
            if (!Number.isNaN(monthDate.getTime())) {
                const monthLabel = monthDate.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
                filterLabels.push(`Zakres: ${monthLabel}`);
            }
        }
        if (search) filterLabels.push(`Szukaj: „${search}”`);
        activeFilters.textContent = filterLabels.join(' · ');
        clearFiltersButton.hidden = !hasMonthFilter && !search;
    };

    const render = () => {
        const filtered = getFiltered();
        renderActiveFilters();
        resultsCount.textContent = `Wyniki: ${formatServiceCount(filtered.length)}`;
        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        page = Math.min(page, totalPages);
        body.replaceChildren();
        if (filtered.length === 0) {
            window.graficonDataState.showPanelEmpty(body, 'Brak zakończonych służb pasujących do kryteriów.');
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
                times.className = 'history-service-meta history-service-times';
                times.textContent = `${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)} · ${duration(service)}`;
                const location = document.createElement('div');
                location.className = 'history-service-meta history-service-route';
                location.textContent = `${service.miejsce_rozpoczecia || '-'} → ${service.miejsce_zakonczenia || '-'}`;
                const company = document.createElement('div');
                company.className = 'history-service-meta history-service-company';
                company.textContent = service.firma || '-';
                const actions = document.createElement('div');
                actions.className = 'history-service-actions';
                if (service.id) {
                    const edit = document.createElement('a');
                    edit.className = 'btn btn-sm btn-outline-light history-edit-button';
                    edit.href = `edytuj-sluzbe.html?id=${encodeURIComponent(service.id)}&from=history`;
                    edit.textContent = 'Edytuj';
                    edit.setAttribute('aria-label', `Edytuj służbę ${service.nazwa_sluzby || ''} z dnia ${formatDate(service.Data)}`);
                    const remove = document.createElement('button');
                    remove.type = 'button';
                    remove.className = 'btn btn-sm btn-outline-danger';
                    remove.textContent = 'Usuń';
                    remove.setAttribute('aria-label', `Usuń służbę ${service.nazwa_sluzby || ''} z dnia ${formatDate(service.Data)}`);
                    remove.addEventListener('click', () => deleteService(service, remove));
                    actions.append(edit, remove);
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
        previousButton.disabled = true;
        nextButton.disabled = true;
        pageInfo.textContent = '';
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
                previousButton.disabled = true;
                nextButton.disabled = true;
                window.graficonDataState.showPanelError(body, 'Nie udało się pobrać historii służb.', load);
            });
    };

    const now = new Date();
    const params = new URLSearchParams(window.location.search);
    const requestedMonth = params.get('month') || '';
    monthInput.value = /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)
        ? requestedMonth
        : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (params.get('result') === 'updated') {
        const editedId = params.get('edited_id') || '';
        if (/^\d+$/.test(editedId)) {
            window.graficonDrafts.clear(`graficon-service-draft:${editedId}`);
        }
        showMessage('success', 'Zmiany zapisano. Jeśli służba nie jest już zakończona, znajdziesz ją w grafiku.');
    }
    [monthInput, allInput, searchInput, sortSelect].forEach((control) => {
        control.addEventListener(control === searchInput ? 'input' : 'change', () => {
            page = 1;
            render();
        });
    });
    previousButton.addEventListener('click', () => { page--; render(); });
    nextButton.addEventListener('click', () => { page++; render(); });
    clearFiltersButton.addEventListener('click', () => {
        allInput.checked = true;
        searchInput.value = '';
        page = 1;
        render();
    });
    load();
})();
