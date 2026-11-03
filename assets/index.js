const servicesBody = document.getElementById('upcoming-services-body');
const scheduleNotes = document.getElementById('schedule-notes');
const otherUsersService = document.getElementById('other-users-service');
const homeAlerts = document.getElementById('home-alerts');
const welcomeMessage = document.getElementById('welcome-message');
const defaultVehicleSection = document.getElementById('default-vehicle-section');
const defaultVehicleNotes = document.getElementById('default-vehicle-notes');
const defaultVehicleServices = document.getElementById('default-vehicle-services');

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
const gaitServicesSync = syncParams.get('gait_services') || syncParams.get('gait_sync');
const gaitAnnouncementsSync = syncParams.get('gait_announcements');
const ztmSync = syncParams.get('ztm_sync');
const cristalbusSync = syncParams.get('cristalbus_sync');

fetch(`api/ustawienia.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać danych użytkownika.');
        }
        return response.json();
    })
    .then((user) => {
        const fullName = `${user.imie || ''} ${user.nazwisko || ''}`.trim();
        welcomeMessage.textContent = fullName ? `Witaj, ${fullName}` : 'Witaj';
    })
    .catch(() => {});

if (gaitServicesSync === 'success') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    renderHomeAlert('success', `Służby GAiT zsynchronizowane. Dodano: ${imported}, zaktualizowano: ${updated}.`);
} else if (gaitServicesSync === 'overlap') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    renderHomeAlert('warning', `Służby GAiT zsynchronizowane (dodano: ${imported}, zaktualizowano: ${updated}), ale wykryto służby nakładające się czasowo. Sprawdź grafik.`);
} else if (gaitServicesSync === 'error') {
    renderHomeAlert('warning', 'Nie udało się zsynchronizować służb GAiT. Sprawdź dane logowania lub <a href="pages/dodaj-sluzbe.html" class="alert-link">zaimportuj grafik ręcznie</a>.');
}

if (gaitAnnouncementsSync === 'success') {
    const announcements = syncParams.get('announcements') || 0;
    renderHomeAlert('info', `Komunikaty GAiT zsynchronizowane. Dodano: ${announcements}.`);
} else if (gaitAnnouncementsSync === 'error') {
    renderHomeAlert('warning', 'Służby GAiT zostały zsynchronizowane, ale nie udało się zsynchronizować komunikatów GAiT.');
}

if (ztmSync === 'success') {
    const count = syncParams.get('ztm_count') || 0;
    renderHomeAlert('info', `Baza pojazdów ZTM zsynchronizowana. Znaleziono ${count} autobusów.`);
} else if (ztmSync === 'error') {
    renderHomeAlert('warning', 'Nie udało się zsynchronizować bazy pojazdów ZTM.');
}

if (cristalbusSync === 'success') {
    const saved = syncParams.get('cristalbus_saved') || 0;
    renderHomeAlert('info', `Historia służb pojazdów zsynchronizowana. Zapisano ${saved} wpisów.`);
} else if (cristalbusSync === 'error') {
    renderHomeAlert('warning', 'Nie udało się zsynchronizować historii służb pojazdów.');
}

if ((syncParams.has('gait_services') || syncParams.has('gait_sync') || syncParams.has('ztm_sync') || syncParams.has('cristalbus_sync')) && window.history.replaceState) {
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
            servicesBody.innerHTML = '<tr><td colspan="8">Brak najbliższych służb.</td></tr>';
            renderHomeAlert('info', 'Twój grafik jest pusty. <a href="pages/dodaj-sluzbe.html" class="alert-link">Zaimportuj dane</a>, aby zobaczyć nadchodzące służby.');
            return;
        }

        services.forEach((service) => {
            const row = document.createElement('tr');
            [
                formatDate(service.Data),
                service.nazwa_sluzby || '-',
                service.uwagi_grafikowe || '-',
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
        servicesBody.innerHTML = '<tr><td colspan="8">Nie udało się pobrać służb.</td></tr>';
    });

fetch(`api/pojazd-domyslny.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać danych pojazdu.');
        }
        return response.json();
    })
    .then((data) => {
        if (!data.vehicle) {
            return;
        }

        const vehicleName = [
            data.vehicle.code,
            [data.vehicle.brand, data.vehicle.model].filter(Boolean).join(' '),
        ].filter(Boolean).join(' - ');
        document.getElementById('default-vehicle-title').textContent = `Mój pojazd domyślny: ${vehicleName}`;
        document.getElementById('default-vehicle-details-link').href = `pages/baza-pojazdow.html?vehicle=${encodeURIComponent(data.vehicle.code)}`;
        defaultVehicleSection.hidden = false;

        defaultVehicleNotes.replaceChildren();
        if (data.notes.length === 0) {
            defaultVehicleNotes.innerHTML = '<p class="text-body-secondary mb-0">Brak nierozwiązanych uwag.</p>';
        } else {
            data.notes.forEach((entry) => {
                const note = document.createElement('div');
                note.className = 'list-group-item list-group-item-dark';
                const meta = document.createElement('div');
                meta.className = 'small text-body-secondary mb-1';
                meta.textContent = `${entry.author || 'Nieznany autor'} · ${entry.created_at}`;
                const content = document.createElement('p');
                content.className = 'mb-0 text-break';
                content.textContent = entry.note;
                note.append(meta, content);
                defaultVehicleNotes.appendChild(note);
            });
        }

        defaultVehicleServices.replaceChildren();
        if (data.services.length === 0) {
            defaultVehicleServices.innerHTML = '<tr><td colspan="2" class="text-body-secondary">Brak dzisiejszych służb.</td></tr>';
            return;
        }

        data.services.forEach((service) => {
            const row = document.createElement('tr');
            [
                service.nazwa_sluzby || '-',
                `${formatTime(service.godzina_rozpoczecia)} - ${formatTime(service.godzina_zakoczenia)}`,
            ].forEach((value) => {
                const cell = document.createElement('td');
                cell.textContent = value;
                row.appendChild(cell);
            });
            defaultVehicleServices.appendChild(row);
        });
    })
    .catch(() => {});

const currentMonth = new Date();
const currentMonthKey = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`;

fetch(`api/statistics.php?month=${encodeURIComponent(currentMonthKey)}&timestamp=${Date.now()}`)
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
            statistics.monthly.total_hours,
            statistics.monthly.working_days,
            statistics.monthly.days_off,
            statistics.monthly.earliest_start,
            statistics.monthly.latest_end,
            statistics.monthly.nearest_day_off,
            statistics.monthly.most_driven_vehicle,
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

const ztmAnnouncementsBody = document.getElementById('ztm-announcements-body');
const gaitAnnouncementsSection = document.getElementById('gait-announcements-section');
const gaitAnnouncementsBody = document.getElementById('gait-announcements-body');
const previousGaitAnnouncementsPage = document.getElementById('previous-gait-announcements-page');
const nextGaitAnnouncementsPage = document.getElementById('next-gait-announcements-page');
const gaitAnnouncementsPageInfo = document.getElementById('gait-announcements-page-info');

let gaitAnnouncements = [];
let gaitAnnouncementsPage = 1;
const gaitAnnouncementsPageSize = 10;

fetch('api/ztm-komunikaty.php?timestamp=' + Date.now())
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać komunikatów ZTM.');
        }
        return response.json();
    })
    .then((data) => {
        ztmAnnouncementsBody.replaceChildren();
        if (!data.items || data.items.length === 0) {
            ztmAnnouncementsBody.innerHTML = '<div class="text-body-secondary">Brak komunikatów ZTM.</div>';
            return;
        }

        data.items.forEach((item) => {
            const link = document.createElement('a');
            link.href = item.link;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'list-group-item list-group-item-action bg-body-secondary border-secondary text-light';

            const wrapper = document.createElement('div');
            wrapper.className = 'd-flex justify-content-between align-items-start gap-3';

            const textWrap = document.createElement('div');
            textWrap.className = 'me-2';

            const date = document.createElement('small');
            date.className = 'text-body-secondary d-block';
            date.textContent = item.date;

            const title = document.createElement('div');
            title.className = 'fw-semibold';
            title.textContent = item.title;

            textWrap.append(date, title);
            wrapper.appendChild(textWrap);

            const badge = document.createElement('span');
            badge.className = 'badge text-bg-warning text-dark';
            badge.textContent = 'ZTM';
            wrapper.appendChild(badge);

            link.appendChild(wrapper);
            ztmAnnouncementsBody.appendChild(link);
        });
    })
    .catch(() => {
        ztmAnnouncementsBody.innerHTML = '<div class="text-body-secondary">Nie udało się pobrać komunikatów ZTM.</div>';
    });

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
                link.className = 'gait-announcement-link';
                link.textContent = 'Otwórz';
                link.setAttribute('aria-label', `Otwórz komunikat ${announcement.name || announcement.number || ''}`.trim());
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

