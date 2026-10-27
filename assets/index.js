const servicesBody = document.getElementById('upcoming-services-body');
const scheduleNotes = document.getElementById('schedule-notes');
const otherUsersService = document.getElementById('other-users-service');
const homeAlerts = document.getElementById('home-alerts');

const formatTime = (value) => value ? value.slice(0, 5) : '-';
const formatDate = (value) => {
    if (!value) {
        return '-';
    }
    const parts = value.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value;
};

const renderHomeAlert = (type, html) => {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show`;
    alert.setAttribute('role', 'alert');
    alert.innerHTML = html;
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'btn-close';
    closeButton.setAttribute('data-bs-dismiss', 'alert');
    closeButton.setAttribute('aria-label', 'Zamknij');
    alert.appendChild(closeButton);
    homeAlerts.appendChild(alert);
};

const syncParams = new URLSearchParams(window.location.search);
const gaitSync = syncParams.get('gait_sync');

if (gaitSync === 'success') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    const announcements = syncParams.get('announcements') || 0;
    const announcementsSuffix = announcements > 0 ? ` Nowe komunikaty GAiT: ${announcements}.` : '';
    renderHomeAlert('success', `Grafik zsynchronizowany z podziałami GAiT. Dodano: ${imported}, zaktualizowano: ${updated}.${announcementsSuffix}`);
} else if (gaitSync === 'overlap') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    const announcements = syncParams.get('announcements') || 0;
    const announcementsSuffix = announcements > 0 ? ` Nowe komunikaty GAiT: ${announcements}.` : '';
    renderHomeAlert('warning', `Grafik zsynchronizowany z podziałami GAiT (dodano: ${imported}, zaktualizowano: ${updated}), ale wykryto służby nakładające się czasowo. Sprawdź grafik.${announcementsSuffix}`);
} else if (gaitSync === 'error') {
    renderHomeAlert('warning', 'Nie udało się automatycznie zsynchronizować grafiku z podziałami GAiT. Sprawdź dane logowania lub <a href="pages/dodaj-sluzbe.html" class="alert-link">zaimportuj grafik ręcznie</a>.');
}

if (syncParams.has('gait_sync') && window.history.replaceState) {
    window.history.replaceState({}, document.title, window.location.pathname);
}

fetch(`api/changelog.php?timestamp=${Date.now()}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((changelog) => {
        if (!changelog || changelog.seen || changelog.history.length === 0) {
            return;
        }

        const modalBody = document.getElementById('changelog-modal-body');
        changelog.history.forEach((entry, index) => {
            const section = document.createElement('div');
            if (index > 0) {
                section.className = 'mt-3 pt-3 border-top border-secondary';
            }

            const heading = document.createElement('h3');
            heading.className = 'h6';
            heading.textContent = `Wersja ${entry.version} (${entry.date})`;
            section.appendChild(heading);

            const list = document.createElement('ul');
            list.className = 'mb-0 ps-3';
            entry.items.forEach((item) => {
                const listItem = document.createElement('li');
                listItem.textContent = item;
                list.appendChild(listItem);
            });
            section.appendChild(list);

            modalBody.appendChild(section);
        });

        const changelogModalElement = document.getElementById('changelog-modal');
        const changelogModal = new bootstrap.Modal(changelogModalElement);
        const markAsSeen = () => {
            fetch('api/changelog.php', { method: 'POST' }).catch(() => {});
        };
        changelogModalElement.addEventListener('hidden.bs.modal', markAsSeen, { once: true });
        changelogModal.show();
    })
    .catch(() => {});


fetch(`api/services.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać danych.');
        }
        return response.json();
    })
    .then((services) => {
        servicesBody.replaceChildren();

        if (services.length === 0) {
            servicesBody.innerHTML = '<tr><td colspan="7">Brak najbliższych służb.</td></tr>';
            renderHomeAlert('info', 'Twój grafik jest pusty. <a href="pages/dodaj-sluzbe.html" class="alert-link">Zaimportuj dane</a>, aby zobaczyć nadchodzące służby.');
            return;
        }

        services.forEach((service) => {
            const row = document.createElement('tr');
            [
                formatDate(service.Data),
                service.nazwa_sluzby || '-',
                formatTime(service.godzina_rozpoczecia),
                service.miejsce_rozpoczecia || '-',
                formatTime(service.godzina_zakoczenia),
                service.miejsce_zakonczenia || '-',
                service.firma || '-',
            ].forEach((value) => {
                const cell = document.createElement('td');
                cell.textContent = value;
                row.appendChild(cell);
            });
            servicesBody.appendChild(row);
        });
    })
    .catch(() => {
        servicesBody.innerHTML = '<tr><td colspan="7">Nie udało się pobrać służb.</td></tr>';
    });

fetch(`api/statistics.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać statystyk.');
        }
        return response.json();
    })
    .then((statistics) => {
        const values = [
            statistics.total_hours,
            statistics.working_days,
            statistics.days_off,
            statistics.earliest_start,
            statistics.latest_end,
            statistics.nearest_day_off,
            statistics.most_driven_vehicle,
        ];

        document.querySelectorAll('#statistics-body td').forEach((cell, index) => {
            cell.textContent = values[index];
        });
    })
    .catch(() => {
        document.querySelectorAll('#statistics-body td').forEach((cell) => {
            cell.textContent = 'Nie udało się pobrać';
        });
    });

fetch(`api/grafik.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się sprawdzić grafiku.');
        }
        return response.json();
    })
    .then((data) => {
        if (data.overlap_ids.length === 0) {
            scheduleNotes.textContent = 'Nie wykryto błędów ani nakładających się służb.';
            return;
        }

        const servicesById = new Map(data.services.map((service) => [service.id, service]));
        scheduleNotes.className = 'alert alert-warning mb-0';
        scheduleNotes.textContent = `Wykryto ${data.overlap_ids.length} służb nakładających się czasowo:`;
        const list = document.createElement('ul');
        list.className = 'mb-0 mt-2';

        data.overlap_ids.forEach((serviceId) => {
            const service = servicesById.get(serviceId);
            const item = document.createElement('li');
            item.textContent = `${service.Data} - ${service.nazwa_sluzby} (${formatTime(service.godzina_rozpoczecia)}-${formatTime(service.godzina_zakoczenia)})`;
            list.appendChild(item);
        });
        scheduleNotes.appendChild(list);
    })
    .catch(() => {
        scheduleNotes.textContent = 'Nie udało się sprawdzić uwag do grafiku.';
    });

fetch(`api/shared-service.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać udostępnionej służby.');
        }
        return response.json();
    })
    .then((service) => {
        if (!service) {
            otherUsersService.textContent = 'Brak udostępnionych najbliższych służb innych użytkowników.';
            return;
        }

        const table = document.createElement('div');
        table.className = 'table-responsive';
        table.innerHTML = '<table class="table table-dark table-striped align-middle mb-0"><thead><tr><th>Osoba</th><th>Data</th><th>Nazwa służby</th><th>Godziny</th><th>Miejsce</th><th>Firma</th></tr></thead><tbody><tr></tr></tbody></table>';
        const row = table.querySelector('tbody tr');
        if (Number(service.is_active) === 1) {
            row.classList.add('table-success');
        }
        [
            `${service.imie || ''} ${service.nazwisko || ''}`.trim() || '-',
            formatDate(service.Data),
            service.nazwa_sluzby || '-',
            `${formatTime(service.godzina_rozpoczecia)}-${formatTime(service.godzina_zakoczenia)}`,
            `${service.miejsce_rozpoczecia || '-'} - ${service.miejsce_zakonczenia || '-'}`,
            service.firma || '-',
        ].forEach((value) => {
            const cell = document.createElement('td');
            cell.textContent = value;
            row.appendChild(cell);
        });
        otherUsersService.replaceChildren(table);
    })
    .catch(() => {
        otherUsersService.textContent = 'Nie udało się pobrać udostępnionej służby.';
    });

const gaitAnnouncementsSection = document.getElementById('gait-announcements-section');
const gaitAnnouncementsBody = document.getElementById('gait-announcements-body');
const previousGaitAnnouncementsPage = document.getElementById('previous-gait-announcements-page');
const nextGaitAnnouncementsPage = document.getElementById('next-gait-announcements-page');
const gaitAnnouncementsPageInfo = document.getElementById('gait-announcements-page-info');

let gaitAnnouncements = [];
let gaitAnnouncementsPage = 1;
const gaitAnnouncementsPageSize = 10;

const renderGaitAnnouncementsPage = () => {
    const totalPages = Math.max(1, Math.ceil(gaitAnnouncements.length / gaitAnnouncementsPageSize));
    gaitAnnouncementsPage = Math.min(gaitAnnouncementsPage, totalPages);
    gaitAnnouncementsBody.replaceChildren();

    if (gaitAnnouncements.length === 0) {
        gaitAnnouncementsBody.innerHTML = '<tr><td colspan="4">Brak komunikatów GAiT. Zaimportuj grafik z GAiT, aby je pobrać.</td></tr>';
    } else {
        const pageAnnouncements = gaitAnnouncements.slice(
            (gaitAnnouncementsPage - 1) * gaitAnnouncementsPageSize,
            gaitAnnouncementsPage * gaitAnnouncementsPageSize
        );

        pageAnnouncements.forEach((announcement) => {
            const row = document.createElement('tr');

            const dateCell = document.createElement('td');
            dateCell.textContent = formatDate(announcement.date);
            row.appendChild(dateCell);

            const nameCell = document.createElement('td');
            nameCell.textContent = announcement.name || '-';
            row.appendChild(nameCell);

            const numberCell = document.createElement('td');
            numberCell.textContent = announcement.number || '-';
            row.appendChild(numberCell);

            const linkCell = document.createElement('td');
            if (announcement.file_url) {
                const link = document.createElement('a');
                link.href = announcement.file_url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = 'Otwórz';
                linkCell.appendChild(link);
            } else {
                linkCell.textContent = '-';
            }
            row.appendChild(linkCell);

            gaitAnnouncementsBody.appendChild(row);
        });
    }

    gaitAnnouncementsPageInfo.textContent = `Strona ${gaitAnnouncementsPage} z ${totalPages}`;
    previousGaitAnnouncementsPage.disabled = gaitAnnouncementsPage <= 1;
    nextGaitAnnouncementsPage.disabled = gaitAnnouncementsPage >= totalPages;
};

previousGaitAnnouncementsPage.addEventListener('click', () => {
    if (gaitAnnouncementsPage > 1) {
        gaitAnnouncementsPage--;
        renderGaitAnnouncementsPage();
    }
});

nextGaitAnnouncementsPage.addEventListener('click', () => {
    if (gaitAnnouncementsPage < Math.ceil(gaitAnnouncements.length / gaitAnnouncementsPageSize)) {
        gaitAnnouncementsPage++;
        renderGaitAnnouncementsPage();
    }
});

fetch(`api/komunikaty.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać komunikatów.');
        }
        return response.json();
    })
    .then((data) => {
        if (!data.enabled) {
            gaitAnnouncementsSection.hidden = true;
            return;
        }

        gaitAnnouncementsSection.hidden = false;
        gaitAnnouncements = data.announcements;
        gaitAnnouncementsPage = 1;
        renderGaitAnnouncementsPage();
    })
    .catch(() => {
        gaitAnnouncementsSection.hidden = false;
        gaitAnnouncementsBody.innerHTML = '<tr><td colspan="4">Nie udało się pobrać komunikatów.</td></tr>';
        gaitAnnouncementsPageInfo.textContent = '';
        previousGaitAnnouncementsPage.disabled = true;
        nextGaitAnnouncementsPage.disabled = true;
    });

