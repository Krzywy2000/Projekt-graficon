(() => {
    const gaitBody = document.getElementById('gait-announcements-body');
    const ztmBody = document.getElementById('ztm-announcements-body');
    const ztmLinks = document.getElementById('ztm-links');
    const announcementsSearch = document.getElementById('announcements-search');
    const announcementsSearchClear = document.getElementById('announcements-search-clear');
    const gaitCount = document.getElementById('gait-announcements-count');
    const ztmCount = document.getElementById('ztm-announcements-count');
    const gaitPrev = document.getElementById('gait-prev');
    const gaitNext = document.getElementById('gait-next');
    const gaitPageInfo = document.getElementById('gait-page-info');
    const ztmPrev = document.getElementById('ztm-prev');
    const ztmNext = document.getElementById('ztm-next');
    const ztmPageInfo = document.getElementById('ztm-page-info');
    let gaitAnnouncements = [];
    let ztmAnnouncements = [];
    let gaitPage = 1;
    let ztmPage = 1;
    let gaitLoaded = false;
    let ztmLoaded = false;
    const pageSize = 20;

    const formatAnnouncementCount = (count) => {
        const lastDigit = count % 10;
        const lastTwoDigits = count % 100;
        const few = lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14);
        return `${count} ${count === 1 ? 'komunikat' : few ? 'komunikaty' : 'komunikatów'}`;
    };
    const matchesSearch = (values) => {
        const searchTerm = announcementsSearch.value.trim().toLocaleLowerCase('pl-PL');
        return !searchTerm || values
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase('pl-PL')
            .includes(searchTerm);
    };
    const formatDate = (value) => {
        const parts = String(value || '').slice(0, 10).split('-');
        return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value || '-';
    };

    const renderGait = () => {
        const filteredAnnouncements = gaitAnnouncements.filter((item) => matchesSearch([
            item.date,
            formatDate(item.date),
            item.name,
            item.number,
        ]));
        const totalPages = Math.max(1, Math.ceil(filteredAnnouncements.length / pageSize));
        gaitPage = Math.min(gaitPage, totalPages);
        gaitCount.textContent = formatAnnouncementCount(filteredAnnouncements.length);
        gaitBody.replaceChildren();
        if (!gaitAnnouncements.length) {
            window.graficonDataState.showPanelEmpty(gaitBody, 'Brak komunikatów GAiT.');
        } else if (!filteredAnnouncements.length) {
            window.graficonDataState.showPanelEmpty(gaitBody, 'Brak komunikatów GAiT pasujących do wyszukiwania.');
        } else {
            filteredAnnouncements.slice((gaitPage - 1) * pageSize, gaitPage * pageSize).forEach((item) => {
                const link = document.createElement('a');
                link.className = 'list-group-item list-group-item-action bg-body-secondary border-secondary text-light';
                if (item.file_url) {
                    link.href = item.file_url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                }
                const wrapper = document.createElement('div');
                wrapper.className = 'd-flex justify-content-between align-items-start gap-3';
                const text = document.createElement('div');
                const date = document.createElement('small');
                date.className = 'text-body-secondary d-block';
                date.textContent = formatDate(item.date);
                const title = document.createElement('div');
                title.className = 'fw-semibold';
                title.textContent = item.name || '-';
                text.append(date, title);
                const badge = document.createElement('span');
                badge.className = 'badge text-bg-warning text-dark';
                badge.textContent = item.number ? `Nr ${item.number}` : 'GAiT';
                wrapper.append(text, badge);
                link.appendChild(wrapper);
                gaitBody.appendChild(link);
            });
        }
        gaitPageInfo.textContent = `Strona ${gaitPage} z ${totalPages}`;
        gaitPrev.disabled = gaitPage <= 1;
        gaitNext.disabled = gaitPage >= totalPages;
    };

    const renderZtm = () => {
        const filteredAnnouncements = ztmAnnouncements.filter((item) => matchesSearch([
            item.date,
            item.title,
            item.city,
        ]));
        const totalPages = Math.max(1, Math.ceil(filteredAnnouncements.length / pageSize));
        ztmPage = Math.min(ztmPage, totalPages);
        ztmCount.textContent = formatAnnouncementCount(filteredAnnouncements.length);
        ztmBody.replaceChildren();
        if (!ztmAnnouncements.length) {
            window.graficonDataState.showPanelEmpty(ztmBody, 'Brak komunikatów ZTM.');
        } else if (!filteredAnnouncements.length) {
            window.graficonDataState.showPanelEmpty(ztmBody, 'Brak komunikatów ZTM pasujących do wyszukiwania.');
        } else {
            filteredAnnouncements.slice((ztmPage - 1) * pageSize, ztmPage * pageSize).forEach((item) => {
                const link = document.createElement('a');
                link.href = item.link;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.className = 'list-group-item list-group-item-action bg-body-secondary border-secondary text-light';
                const wrapper = document.createElement('div');
                wrapper.className = 'd-flex justify-content-between align-items-start gap-3';
                const text = document.createElement('div');
                const date = document.createElement('small');
                date.className = 'text-body-secondary d-block';
                date.textContent = item.date || '-';
                const title = document.createElement('div');
                title.className = 'fw-semibold';
                title.textContent = item.title || '-';
                text.append(date, title);
                const badge = document.createElement('span');
                badge.className = item.city === 'Gdańsk' ? 'badge text-bg-danger' : 'badge badge-graficon-info';
                badge.textContent = item.city ? `ZTM ${item.city}` : 'ZTM';
                wrapper.append(text, badge);
                link.appendChild(wrapper);
                ztmBody.appendChild(link);
            });
        }
        ztmPageInfo.textContent = `Strona ${ztmPage} z ${totalPages}`;
        ztmPrev.disabled = ztmPage <= 1;
        ztmNext.disabled = ztmPage >= totalPages;
    };

    gaitPrev.addEventListener('click', () => { gaitPage--; renderGait(); });
    gaitNext.addEventListener('click', () => { gaitPage++; renderGait(); });
    ztmPrev.addEventListener('click', () => { ztmPage--; renderZtm(); });
    ztmNext.addEventListener('click', () => { ztmPage++; renderZtm(); });
    announcementsSearch.addEventListener('input', () => {
        gaitPage = 1;
        ztmPage = 1;
        announcementsSearchClear.classList.toggle('d-none', announcementsSearch.value.length === 0);
        if (gaitLoaded) renderGait();
        if (ztmLoaded) renderZtm();
    });
    announcementsSearchClear.addEventListener('click', () => {
        announcementsSearch.value = '';
        announcementsSearch.dispatchEvent(new Event('input', { bubbles: true }));
        announcementsSearch.focus();
    });

    window.graficonDataState.showPanelLoading(gaitBody, 'Ładowanie komunikatów GAiT...');
    fetch(`../api/komunikaty.php?timestamp=${Date.now()}`)
        .then((response) => response.ok ? response.json() : Promise.reject(new Error()))
        .then((data) => {
            gaitAnnouncements = data.enabled ? (data.announcements || []) : [];
            gaitLoaded = true;
            window.graficonDataState.setBusy(gaitBody, false);
            renderGait();
        })
        .catch(() => window.graficonDataState.showPanelError(gaitBody, 'Nie udało się pobrać komunikatów GAiT.', () => window.location.reload()));

    window.graficonDataState.showPanelLoading(ztmBody, 'Ładowanie komunikatów ZTM...');
    fetch(`../api/ztm-komunikaty.php?timestamp=${Date.now()}`)
        .then((response) => response.ok ? response.json() : Promise.reject(new Error()))
        .then((data) => {
            window.graficonDataState.setBusy(ztmBody, false);
            ztmBody.replaceChildren();
            ztmLinks.replaceChildren();
            ztmAnnouncements = Array.isArray(data.items) ? data.items : [];
            ztmLoaded = true;
            renderZtm();
            (data.cities || []).forEach((city) => {
                const lower = city.toLocaleLowerCase('pl-PL');
                let url = '';
                if (lower.includes('gda')) url = 'https://ztm.gda.pl/';
                if (lower.includes('pozn')) url = 'https://www.ztm.poznan.pl/';
                if (url) {
                    const link = document.createElement('a');
                    link.href = url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    link.className = 'btn btn-outline-info btn-sm';
                    link.textContent = `Oficjalna strona ZTM ${city} →`;
                    ztmLinks.appendChild(link);
                }
            });
        })
        .catch(() => window.graficonDataState.showPanelError(ztmBody, 'Nie udało się pobrać komunikatów ZTM.', () => window.location.reload()));
})();
