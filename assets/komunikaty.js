(() => {
    const gaitBody = document.getElementById('gait-announcements-body');
    const ztmBody = document.getElementById('ztm-announcements-body');
    const ztmLinks = document.getElementById('ztm-links');
    const gaitPrev = document.getElementById('gait-prev');
    const gaitNext = document.getElementById('gait-next');
    const gaitPageInfo = document.getElementById('gait-page-info');
    let gaitAnnouncements = [];
    let gaitPage = 1;
    const pageSize = 20;

    const formatDate = (value) => {
        const parts = String(value || '').slice(0, 10).split('-');
        return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value || '-';
    };

    const renderGait = () => {
        const totalPages = Math.max(1, Math.ceil(gaitAnnouncements.length / pageSize));
        gaitPage = Math.min(gaitPage, totalPages);
        gaitBody.replaceChildren();
        if (!gaitAnnouncements.length) {
            window.graficonDataState.showPanelEmpty(gaitBody, 'Brak komunikatów GAiT.');
        } else {
            gaitAnnouncements.slice((gaitPage - 1) * pageSize, gaitPage * pageSize).forEach((item) => {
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

    gaitPrev.addEventListener('click', () => { gaitPage--; renderGait(); });
    gaitNext.addEventListener('click', () => { gaitPage++; renderGait(); });

    window.graficonDataState.showPanelLoading(gaitBody, 'Ładowanie komunikatów GAiT...');
    fetch(`../api/komunikaty.php?timestamp=${Date.now()}`)
        .then((response) => response.ok ? response.json() : Promise.reject(new Error()))
        .then((data) => {
            gaitAnnouncements = data.enabled ? (data.announcements || []) : [];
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
            const items = data.items || [];
            if (items.length === 0) {
                window.graficonDataState.showPanelEmpty(ztmBody, 'Brak komunikatów ZTM.');
            }
            items.forEach((item) => {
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
