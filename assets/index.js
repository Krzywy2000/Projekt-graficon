const servicesBody = document.getElementById('upcoming-services-body');
const serviceColumnLabels = [
    'Data',
    'Nazwa służby',
    'Liczba pojazdów',
    'Uwaga grafikowa',
    'Godzina rozpoczęcia',
    'Miejsce rozpoczęcia',
    'Godzina zakończenia',
    'Czas pracy',
    'Miejsce zakończenia',
    'Firma',
];
const scheduleNotes = document.getElementById('schedule-notes');
const otherUsersService = document.getElementById('other-users-service');
const homeAlerts = document.getElementById('home-alerts');
const welcomeMessage = document.getElementById('welcome-message');
const welcomeEyebrow = document.getElementById('welcome-eyebrow');
const welcomeSyncStatus = document.getElementById('welcome-sync-status');
const welcomeSyncTime = document.getElementById('welcome-sync-time');
const welcomeSyncResults = document.getElementById('welcome-sync-results');
const setWelcomeSyncTime = (timestamp) => {
    const syncDate = timestamp ? new Date(timestamp) : null;
    const time = syncDate && !Number.isNaN(syncDate.getTime())
        ? syncDate.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
        : '—';
    welcomeSyncTime.textContent = `Ostatnia synchronizacja: ${time}`;
};
const defaultVehicleSection = document.getElementById('default-vehicle-section');
const defaultVehicleNotes = document.getElementById('default-vehicle-notes');
const defaultVehicleServices = document.getElementById('default-vehicle-services');
const defaultVehicleDetailsButton = document.getElementById('default-vehicle-details-button');
const defaultVehicleDetailsTitle = document.getElementById('default-vehicle-details-title');
const defaultVehicleDetailsList = document.getElementById('default-vehicle-details-list');
const defaultVehicleSeatType = document.getElementById('default-vehicle-seat-type');
const defaultVehiclePhoto = document.getElementById('default-vehicle-photo');
const defaultVehiclePhotoStatus = document.getElementById('default-vehicle-photo-status');
const defaultVehicleHistoryStatus = document.getElementById('default-vehicle-history-status');
const defaultVehicleHistoryBody = document.getElementById('default-vehicle-history-body');
const defaultVehicleNotesStatus = document.getElementById('default-vehicle-notes-status');
const defaultVehicleNotesList = document.getElementById('default-vehicle-notes-list');
const dataState = window.graficonDataState;
let defaultVehicleData = null;

dataState.showPanelLoading(document.getElementById('upcoming-services-body'), 'Ładowanie najbliższych dni...');
dataState.showPanelLoading(scheduleNotes, 'Sprawdzanie grafiku...');
dataState.showPanelLoading(otherUsersService, 'Pobieranie udostępnionych służb...');
const ztmAnnouncementsLoadingBody = document.getElementById('ztm-announcements-body');
if (ztmAnnouncementsLoadingBody) {
    dataState.showPanelLoading(ztmAnnouncementsLoadingBody, 'Ładowanie komunikatów ZTM...');
}

const defaultVehicleDetailLabels = {
    vehicleCode: 'Numer taborowy',
    carrirer: 'Operator',
    transportationType: 'Rodzaj pojazdu',
    vehicleCharacteristics: 'Charakterystyka',
    brand: 'Marka',
    model: 'Model',
    productionYear: 'Rok produkcji',
    length: 'Długość [m]',
    seats: 'Liczba miejsc siedzących',
    standingPlaces: 'Liczba miejsc stojących',
    floorHeight: 'Wysokość podłogi',
    driveType: 'Rodzaj napędu',
    passengersDoors: 'Liczba drzwi',
    airConditioning: 'Klimatyzacja',
    monitoring: 'Monitoring',
    internalMonitor: 'Monitor wewnętrzny',
    kneelingMechanism: 'Przyklęk',
    wheelchairsRamp: 'Rampa dla wózków',
    usb: 'USB',
    voiceAnnouncements: 'Zapowiedzi głosowe',
    aed: 'AED',
    bikeHolders: 'Mocowanie rowerów',
    ticketMachine: 'Biletomat',
    historicVehicle: 'Pojazd zabytkowy',
    bidirectional: 'Pojazd dwukierunkowy',
    patron: 'Patron',
};

const appendVehicleDetail = (labelText, value) => {
    const label = document.createElement('dt');
    label.className = 'col-sm-5 text-body-secondary';
    label.textContent = labelText;
    const description = document.createElement('dd');
    description.className = 'col-sm-7';
    description.textContent = typeof value === 'boolean'
        ? (value ? 'Tak' : 'Nie')
        : (value === null || value === undefined || value === '' ? '-' : String(value));
    defaultVehicleDetailsList.append(label, description);
};

const loadDefaultVehicleDetails = () => {
    if (!defaultVehicleData) {
        return;
    }

    const { code, details = {}, seat_type: seatType } = defaultVehicleData;
    defaultVehicleDetailsTitle.textContent = `Szczegóły pojazdu ${code}`;
    defaultVehicleDetailsList.replaceChildren();
    Object.entries(defaultVehicleDetailLabels).forEach(([key, label]) => {
        if (Object.prototype.hasOwnProperty.call(details, key)) {
            appendVehicleDetail(label, details[key]);
        }
    });
    if (details.url) {
        const label = document.createElement('dt');
        label.className = 'col-sm-5 text-body-secondary';
        label.textContent = 'Źródło';
        const description = document.createElement('dd');
        description.className = 'col-sm-7';
        const link = document.createElement('a');
        link.href = details.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Zobacz w bazie ZTM';
        description.appendChild(link);
        defaultVehicleDetailsList.append(label, description);
    }
    appendVehicleDetail('Domyślny użytkownik', defaultVehicleData.default_user || 'Brak');

    defaultVehicleSeatType.className = 'badge';
    if (seatType === 'old' || seatType === 'new') {
        defaultVehicleSeatType.textContent = seatType === 'old' ? 'Stary fotel' : 'Nowy fotel';
        defaultVehicleSeatType.classList.add(seatType === 'old' ? 'bg-danger' : 'bg-success');
    } else {
        defaultVehicleSeatType.classList.add('d-none');
    }

    defaultVehiclePhoto.classList.add('d-none');
    defaultVehiclePhotoStatus.textContent = 'Sprawdzanie zdjęcia pojazdu...';
    defaultVehiclePhoto.onload = () => {
        defaultVehiclePhoto.classList.remove('d-none');
        defaultVehiclePhotoStatus.textContent = 'Zdjęcie pojazdu';
    };
    defaultVehiclePhoto.onerror = () => {
        defaultVehiclePhoto.classList.add('d-none');
        defaultVehiclePhotoStatus.textContent = 'Brak dodanego zdjęcia.';
    };
    defaultVehiclePhoto.src = `api/ztm-pojazd-zdjecie.php?vehicle=${encodeURIComponent(code)}&timestamp=${Date.now()}`;

    defaultVehicleHistoryStatus.textContent = 'Trwa odczyt historii...';
    defaultVehicleHistoryBody.replaceChildren();
    fetch(`api/cristalbus-history.php?vehicle=${encodeURIComponent(code)}&timestamp=${Date.now()}`)
        .then((response) => {
            if (!response.ok) throw new Error('Nie udało się odczytać historii pojazdu.');
            return response.json();
        })
        .then((data) => {
            const history = data.history ?? [];
            defaultVehicleHistoryStatus.textContent = history.length === 0
                ? 'Brak służb pojazdu w ostatnich dniach.'
                : `Znaleziono ${history.length} ostatnich służb.`;
            if (history.length === 0) {
                const row = document.createElement('tr');
                const cell = document.createElement('td');
                cell.colSpan = 4;
                cell.textContent = 'Brak danych.';
                row.appendChild(cell);
                defaultVehicleHistoryBody.appendChild(row);
                return;
            }
            history.forEach((entry) => {
                const row = document.createElement('tr');
                [entry.date, entry.service, entry.from, entry.to].forEach((value) => {
                    const cell = document.createElement('td');
                    cell.textContent = value || '-';
                    row.appendChild(cell);
                });
                defaultVehicleHistoryBody.appendChild(row);
            });
        })
        .catch(() => {
            defaultVehicleHistoryStatus.textContent = 'Nie udało się odczytać historii pojazdu.';
        });

    defaultVehicleNotesStatus.textContent = 'Trwa odczyt uwag...';
    defaultVehicleNotesList.replaceChildren();
    fetch(`api/cristalbus-history.php?action=notes&vehicle=${encodeURIComponent(code)}&timestamp=${Date.now()}`)
        .then((response) => {
            if (!response.ok) throw new Error('Nie udało się odczytać uwag.');
            return response.json();
        })
        .then((data) => {
            const notes = data.notes ?? [];
            defaultVehicleNotesStatus.textContent = notes.length === 0 ? 'Brak zapisanych uwag.' : `Liczba uwag: ${notes.length}`;
            notes.forEach((entry) => {
                const item = document.createElement('div');
                item.className = entry.resolved_at
                    ? 'list-group-item bg-success text-white border-success'
                    : 'list-group-item list-group-item-dark';
                const meta = document.createElement('div');
                meta.className = 'small text-body-secondary mb-1';
                meta.textContent = `${entry.author || 'Nieznany autor'} · ${entry.created_at}`;
                const content = document.createElement('p');
                content.className = 'mb-0 text-break';
                content.textContent = entry.note;
                item.append(meta, content);
                if (entry.resolved_at) {
                    const resolved = document.createElement('p');
                    resolved.className = 'small text-white mb-0 mt-2';
                    resolved.textContent = `Rozwiązane: ${entry.resolved_at_formatted} przez ${entry.resolved_by_author || 'Nieznanego użytkownika'}`;
                    item.appendChild(resolved);
                }
                defaultVehicleNotesList.appendChild(item);
            });
        })
        .catch(() => {
            defaultVehicleNotesStatus.textContent = 'Nie udało się odczytać uwag.';
        });
};

defaultVehicleDetailsButton.addEventListener('click', loadDefaultVehicleDetails);

const formatTime = (value) => value ? value.slice(0, 5) : '-';
const formatDate = (value) => {
    if (!value) {
        return '-';
    }
    const parts = value.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value;
};
const formatServiceDate = (value) => {
    const formattedDate = formatDate(value);
    if (formattedDate === '-') return '-';
    const date = new Date(`${value.slice(0, 10)}T12:00:00`);
    if (Number.isNaN(date.getTime())) return formattedDate;
    const weekday = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' }).format(date);
    return `${formattedDate} (${weekday})`;
};
const calculateServiceDuration = (service) => {
    if (!service.godzina_rozpoczecia || !service.godzina_zakoczenia) return '-';
    try {
        const [startH, startM] = service.godzina_rozpoczecia.slice(0, 5).split(':').map(Number);
        const [endH, endM] = service.godzina_zakoczenia.slice(0, 5).split(':').map(Number);
        let minutes = (endH * 60 + endM) - (startH * 60 + startM);
        if (minutes < 0) minutes += 24 * 60;
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    } catch {
        return '-';
    }
};
const hasVehicleCount = (service) =>
    service.liczba_pojazdow !== null &&
    service.liczba_pojazdow !== undefined &&
    service.liczba_pojazdow !== '';

const renderHomeAlert = (type, html) => {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} alert-dismissible fade show py-2 px-3 mb-2 small`;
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
const syncSeverityOrder = { success: 0, warning: 1, error: 2 };
let currentSyncSeverity = -1;
const renderSyncSummaryItem = (message, type = 'success') => {
    const item = document.createElement('li');
    item.className = `welcome-sync-item is-${type}`;
    const indicator = document.createElement('span');
    indicator.className = 'welcome-sync-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = message;
    item.append(indicator, label);
    welcomeSyncResults.appendChild(item);

    setWelcomeSyncTime(syncAt);

    const severity = syncSeverityOrder[type];
    if (severity >= currentSyncSeverity) {
        currentSyncSeverity = severity;
        welcomeSyncStatus.textContent = {
            success: 'Synchronizacja zakończona.',
            warning: 'Synchronizacja zakończona z ostrzeżeniem.',
            error: 'Synchronizacja wymaga uwagi.',
        }[type];
    }
};

const syncParams = new URLSearchParams(window.location.search);
const syncTimestamp = syncParams.get('sync_at');
const parsedSyncAt = syncTimestamp ? new Date(syncTimestamp) : new Date();
const syncAt = Number.isNaN(parsedSyncAt.getTime()) ? new Date() : parsedSyncAt;
const gaitServicesSync = syncParams.get('gait_services') || syncParams.get('gait_sync');
const gaitAnnouncementsSync = syncParams.get('gait_announcements');
const ztmSync = syncParams.get('ztm_sync');
const cristalbusSync = syncParams.get('cristalbus_sync');

let welcomeLoadError = null;
const welcomeDate = new Date();
if (welcomeEyebrow) {
    const weekday = welcomeDate.toLocaleDateString('pl-PL', {
        weekday: 'long',
    }).toLocaleUpperCase('pl-PL');
    const date = welcomeDate.toLocaleDateString('pl-PL', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).toLocaleUpperCase('pl-PL');
    welcomeEyebrow.textContent = `${weekday} · ${date}`;
}
const loadWelcomeUser = () => fetch(`api/ustawienia.php?timestamp=${Date.now()}`)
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
        welcomeMessage.textContent = fullName ? `Dzień dobry, ${fullName}!` : 'Dzień dobry!';
        setWelcomeSyncTime(user.last_sync_at || (syncTimestamp ? syncAt : null));
        welcomeLoadError?.remove();
        welcomeLoadError = null;
    })
    .catch(() => {
        if (!welcomeLoadError) {
            welcomeLoadError = document.createElement('div');
            welcomeMessage.parentElement.appendChild(welcomeLoadError);
        }
        dataState.showPanelError(welcomeLoadError, 'Nie udało się pobrać danych użytkownika.', loadWelcomeUser);
    });
loadWelcomeUser();

if (gaitServicesSync === 'success') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    renderSyncSummaryItem(`Służby GAiT zsynchronizowane. Dodano: ${imported}, zaktualizowano: ${updated}.`);
} else if (gaitServicesSync === 'overlap') {
    const imported = syncParams.get('imported') || 0;
    const updated = syncParams.get('updated') || 0;
    renderSyncSummaryItem('Służby GAiT zsynchronizowane z wykrytymi nakładającymi się służbami.', 'warning');
    renderHomeAlert('warning', `Służby GAiT zsynchronizowane (dodano: ${imported}, zaktualizowano: ${updated}), ale wykryto służby nakładające się czasowo. Sprawdź grafik.`);
} else if (gaitServicesSync === 'error') {
    renderSyncSummaryItem('Nie udało się zsynchronizować służb GAiT.', 'error');
    renderHomeAlert('warning', 'Nie udało się zsynchronizować służb GAiT. Sprawdź dane logowania lub <a href="pages/dodaj-sluzbe.html" class="alert-link">zaimportuj grafik ręcznie</a>.');
}

if (gaitAnnouncementsSync === 'success') {
    const announcements = syncParams.get('announcements') || 0;
    renderSyncSummaryItem(`Komunikaty GAiT zsynchronizowane. Dodano: ${announcements}.`);
} else if (gaitAnnouncementsSync === 'error') {
    renderSyncSummaryItem('Nie udało się zsynchronizować komunikatów GAiT.', 'error');
    renderHomeAlert('warning', 'Służby GAiT zostały zsynchronizowane, ale nie udało się zsynchronizować komunikatów GAiT.');
}

if (ztmSync === 'success') {
    const count = syncParams.get('ztm_count') || 0;
    renderSyncSummaryItem(`Baza pojazdów ZTM zsynchronizowana. Znaleziono ${count} autobusów.`);
} else if (ztmSync === 'error') {
    renderSyncSummaryItem('Nie udało się zsynchronizować bazy pojazdów ZTM.', 'error');
    renderHomeAlert('warning', 'Nie udało się zsynchronizować bazy pojazdów ZTM.');
}

if (cristalbusSync === 'success') {
    const saved = syncParams.get('gdansk_saved') || 0;
    renderSyncSummaryItem(`Historia usług pojazdów zsynchronizowana z Cristalbus. Wpisów: ${saved}.`);
} else if (cristalbusSync === 'error') {
    renderSyncSummaryItem('Nie udało się zsynchronizować historii usług pojazdów.', 'error');
    renderHomeAlert('warning', 'Nie udało się zsynchronizować historii serwisów pojazdów z Cristalbus.');
}

if ((syncParams.has('gait_services') || syncParams.has('gait_sync') || syncParams.has('ztm_sync') || syncParams.has('cristalbus_sync')) && window.history.replaceState) {
    window.history.replaceState({}, document.title, window.location.pathname);
}

fetch(`api/changelog.php?timestamp=${Date.now()}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((changelog) => {
        // Jeśli nie ma danych, użytkownik już widział tę wersję, lub brak wpisów - nie pokazuj popup
        if (!changelog || changelog.seen || changelog.history.length === 0) {
            return;
        }

        // Buduj zawartość popupu z historią changelogu
        const modalBody = document.getElementById('changelog-modal-body');
        changelog.history.forEach((entry, index) => {
            const section = document.createElement('div');
            if (index > 0) {
                section.className = 'mt-3 pt-3 border-top border-secondary';
            }

            // Nagłówek z wersją i datą
            const heading = document.createElement('h3');
            heading.className = 'h6';
            heading.textContent = `Wersja ${entry.version} (${entry.date})`;
            section.appendChild(heading);

            // Lista zmian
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

        // Pokaż modal i zarejestruj callback do oznaczenia changelogu jako obejrzanego
        const changelogModalElement = document.getElementById('changelog-modal');
        const changelogModal = new bootstrap.Modal(changelogModalElement);
        const markAsSeen = () => {
            // POST do api/changelog.php aby oznaczyć że użytkownik obejrzał tę wersję
            fetch('api/changelog.php', { method: 'POST' }).catch(() => {});
        };
        // Callback uruchomi się gdy użytkownik zamknie modal
        changelogModalElement.addEventListener('hidden.bs.modal', markAsSeen, { once: true });
        changelogModal.show();
    })
    .catch(() => {});


const currentServiceBar = document.getElementById('current-service-bar');
let currentServiceCandidates = [];
let currentServiceEnd = null;
let currentServiceCountdown = null;
let currentServiceCountdownLabel = 'Do końca';
let currentServiceCountdownItems = [];
const parseServiceBounds = (service) => {
    if (!service.Data || !service.godzina_rozpoczecia || !service.godzina_zakoczenia) return null;
    const date = service.Data.slice(0, 10);
    const start = new Date(`${date}T${service.godzina_rozpoczecia.slice(0, 8)}`);
    const end = new Date(`${date}T${service.godzina_zakoczenia.slice(0, 8)}`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    if (hasVehicleCount(service)) end.setMinutes(end.getMinutes() + 1);
    else if (end <= start) end.setDate(end.getDate() + 1);
    return { start, end };
};
const currentServiceDetailFields = [
    ['Data', 'Data'],
    ['Nazwa służby', 'nazwa_sluzby'],
    ['Godzina rozpoczęcia', 'godzina_rozpoczecia'],
    ['Miejsce rozpoczęcia', 'miejsce_rozpoczecia'],
    ['Godzina zakończenia', 'godzina_zakoczenia'],
    ['Miejsce zakończenia', 'miejsce_zakonczenia'],
    ['Firma', 'firma'],
    ['Numer taborowy pojazdu', 'numer_taborowy'],
    ['Uwagi', 'uwagi'],
];
const openCurrentServiceDetails = (id) => {
    const modalElement = document.getElementById('current-service-modal');
    const list = document.getElementById('current-service-modal-list');
    const message = document.getElementById('current-service-modal-message');
    document.getElementById('current-service-edit-link').href = `pages/edytuj-sluzbe.html?id=${encodeURIComponent(id)}`;
    list.replaceChildren();
    message.textContent = 'Ładowanie szczegółów...';
    message.className = 'small text-body-secondary';
    bootstrap.Modal.getOrCreateInstance(modalElement).show();

    fetch(`api/edytuj-sluzbe.php?id=${encodeURIComponent(id)}&timestamp=${Date.now()}`)
        .then((response) => {
            if (response.status === 401) {
                window.location.href = 'pages/logowanie.html';
                return Promise.reject(new Error('Wymagane logowanie.'));
            }
            if (!response.ok) throw new Error('Nie znaleziono służby.');
            return response.json();
        })
        .then((service) => {
            message.textContent = '';
            currentServiceDetailFields.forEach(([labelText, key]) => {
                const label = document.createElement('dt');
                label.className = 'col-sm-5 text-body-secondary';
                label.textContent = labelText;
                const value = document.createElement('dd');
                value.className = 'col-sm-7';
                value.textContent = key === 'Data'
                    ? formatServiceDate(service[key])
                    : key.includes('godzina') ? formatTime(service[key]) : (service[key] || '-');
                list.append(label, value);
            });
        })
        .catch(() => {
            message.className = 'alert alert-danger mb-0';
            message.textContent = 'Nie udało się pobrać szczegółów służby.';
        });
};

const isServiceInProgress = (service, now) => {
    const bounds = parseServiceBounds(service);
    return bounds && bounds.start <= now && now < bounds.end;
};
const isServiceCompleted = (service, now) => {
    const bounds = parseServiceBounds(service);
    return bounds && bounds.end <= now;
};

const renderCurrentService = () => {
    if (!currentServiceBar) return;
    const now = new Date();
    const current = currentServiceCandidates.find((service) => isServiceInProgress(service, now));
    const upcoming = currentServiceCandidates
        .map((service) => ({ service, bounds: parseServiceBounds(service) }))
        .filter(({ bounds }) => bounds && bounds.start > now)
        .sort((first, second) => first.bounds.start - second.bounds.start)[0];
    const upcomingWithinFourHours = upcoming?.bounds.start - now <= 4 * 60 * 60 * 1000
        ? upcoming.service
        : null;
    const upcomingToDisplay = upcomingWithinFourHours;

    if (!current && !upcomingToDisplay) {
        currentServiceEnd = null;
        currentServiceCountdown = null;
        currentServiceCountdownLabel = 'Do końca';
        currentServiceCountdownItems = [];
        currentServiceBar.classList.remove('current-service-upcoming');
        currentServiceBar.hidden = true;
        currentServiceBar.replaceChildren();
        return;
    }
    const part = (text, className) => {
        const span = document.createElement('span');
        if (className) span.className = className;
        span.textContent = text;
        return span;
    };
    currentServiceBar.classList.remove('current-service-upcoming');
    currentServiceBar.replaceChildren();
    currentServiceCountdownItems = [];

    const renderServiceCard = (service, isUpcoming) => {
        const bounds = parseServiceBounds(service);
        if (!bounds) return;
        const card = document.createElement('div');
        card.className = `current-service-card ${isUpcoming ? 'current-service-card-upcoming' : 'current-service-card-active'}`;
        card.replaceChildren(
            part(isUpcoming ? 'Najbliższa służba' : 'Trwa służba', 'badge'),
            part(service.nazwa_sluzby || '-', 'fw-bold'),
            part(formatServiceDate(service.Data)),
            part(`${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)}`),
            part(`${service.miejsce_rozpoczecia || '-'} → ${service.miejsce_zakonczenia || '-'}`),
        );

        const countdownBreak = document.createElement('span');
        countdownBreak.className = 'current-service-countdown-break';
        countdownBreak.setAttribute('aria-hidden', 'true');
        card.appendChild(countdownBreak);
        const countdown = part('', 'current-service-countdown');
        countdown.setAttribute('aria-live', 'off');
        card.appendChild(countdown);
        currentServiceCountdownItems.push({
            element: countdown,
            target: isUpcoming ? bounds.start : bounds.end,
            label: isUpcoming ? 'Do rozpoczęcia' : 'Do końca',
        });

        if (service.id) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'current-service-link ms-lg-auto';
            button.textContent = 'Szczegóły →';
            button.addEventListener('click', () => openCurrentServiceDetails(service.id));
            card.appendChild(button);
        }

        if (!isUpcoming) {
            const percent = Math.min(100, Math.max(0, ((now - bounds.start) / (bounds.end - bounds.start)) * 100));
            const progress = document.createElement('div');
            progress.className = 'current-service-progress';
            progress.setAttribute('role', 'progressbar');
            progress.setAttribute('aria-label', 'Postęp służby');
            progress.setAttribute('aria-valuemin', '0');
            progress.setAttribute('aria-valuemax', '100');
            progress.setAttribute('aria-valuenow', String(Math.round(percent)));
            const progressFill = document.createElement('div');
            progressFill.style.width = `${percent}%`;
            progress.appendChild(progressFill);
            card.appendChild(progress);
        }
        currentServiceBar.appendChild(card);
    };

    if (current) renderServiceCard(current, false);
    if (upcomingToDisplay) renderServiceCard(upcomingToDisplay, true);
    updateCurrentServiceCountdown();
    currentServiceBar.hidden = false;
};
const updateCurrentServiceCountdown = () => {
    if (currentServiceCountdownItems.length === 0) return;
    const now = new Date();
    let shouldRefresh = false;
    currentServiceCountdownItems.forEach((item) => {
        const remainingSeconds = Math.max(0, Math.ceil((item.target - now) / 1000));
        if (remainingSeconds === 0) shouldRefresh = true;
        const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
        const minutes = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
        const seconds = String(remainingSeconds % 60).padStart(2, '0');
        item.element.textContent = `${item.label}: ${hours}:${minutes}:${seconds}`;
    });
    if (shouldRefresh) renderCurrentService();
};

let renderedUpcomingServiceItems = null;
const renderUpcomingServices = () => {
    const now = new Date();
    const upcomingServices = currentServiceCandidates.filter((service) => (
        !isServiceInProgress(service, now) && !isServiceCompleted(service, now)
    ));
    renderedUpcomingServiceItems = upcomingServices;

    const weekCalendar = document.getElementById('home-week-calendar');
    weekCalendar.replaceChildren();
    servicesBody.replaceChildren();

    const firstDay = new Date(now);
    firstDay.setHours(0, 0, 0, 0);
    const weekdayNames = ['PON', 'WT', 'ŚR', 'CZW', 'PT', 'SOB', 'ND'];

    for (let index = 0; index < 7; index++) {
        const date = new Date(firstDay);
        date.setDate(firstDay.getDate() + index);
        const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const dayServices = currentServiceCandidates
            .filter((service) => String(service.Data).slice(0, 10) === dateKey)
            .sort((first, second) => (
                String(first.godzina_rozpoczecia).localeCompare(String(second.godzina_rozpoczecia))
            ));
        const isToday = dateKey === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const day = document.createElement('a');
        day.className = `home-week-day${isToday ? ' home-week-day-today' : ''}${dayServices.length ? ' home-week-day-has-service' : ' home-week-day-off'}`;
        day.href = `pages/grafik.html?date=${encodeURIComponent(dateKey)}`;
        const dateLabel = new Intl.DateTimeFormat('pl-PL', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        }).format(date);
        day.setAttribute('aria-label', `Otwórz grafik: ${dateLabel}`);
        const name = document.createElement('span');
        name.className = 'home-week-day-name';
        name.textContent = weekdayNames[(date.getDay() + 6) % 7];
        const number = document.createElement('span');
        number.className = 'home-week-day-number';
        number.textContent = String(date.getDate());
        const status = document.createElement('span');
        status.className = 'home-week-day-status';
        if (dayServices.length > 0) {
            status.replaceChildren();
            dayServices.forEach((service) => {
                const time = document.createElement('span');
                time.className = 'home-week-day-time';
                const start = document.createElement('span');
                start.textContent = formatTime(service.godzina_rozpoczecia);
                const separator = document.createTextNode('–');
                const end = document.createElement('span');
                end.textContent = formatTime(service.godzina_zakoczenia);
                time.append(start, separator, end);
                status.appendChild(time);
            });
        } else {
            status.textContent = 'Wolne';
        }
        day.append(name, number, status);
        weekCalendar.appendChild(day);
    }

    if (upcomingServices.length === 0) {
        dataState.showPanelEmpty(servicesBody, 'Brak najbliższych służb.');
        return;
    }

    upcomingServices.slice(0, 5).forEach((service) => {
        const bounds = parseServiceBounds(service);
        const item = document.createElement('article');
        item.className = 'home-upcoming-item';
        const date = document.createElement('div');
        date.className = 'home-upcoming-day';
        const dateValue = String(service.Data).slice(0, 10);
        const dateParts = dateValue.split('-');
        const serviceDate = new Date(`${dateValue}T12:00:00`);
        const dateNumber = document.createElement('span');
        dateNumber.textContent = dateParts.length === 3 ? dateParts[2] : '-';
        date.appendChild(dateNumber);
        if (dateParts.length === 3 && !Number.isNaN(serviceDate.getTime())) {
            const monthPart = new Intl.DateTimeFormat('pl-PL', {
                day: 'numeric',
                month: 'long',
            }).formatToParts(serviceDate).find((part) => part.type === 'month');
            const weekday = document.createElement('span');
            weekday.className = 'home-upcoming-date-weekday';
            weekday.textContent = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' }).format(serviceDate);
            date.title = new Intl.DateTimeFormat('pl-PL', {
                day: 'numeric',
                month: 'long',
                weekday: 'long',
            }).format(serviceDate);
            if (monthPart) {
                const month = document.createElement('span');
                month.className = 'home-upcoming-date-month';
                month.textContent = monthPart.value;
                date.append(month);
            }
            date.append(weekday);
        }
        const main = document.createElement('div');
        const name = document.createElement('div');
        name.className = 'home-upcoming-name';
        name.textContent = service.nazwa_sluzby || '-';
        const startLocation = document.createElement('div');
        startLocation.className = 'home-upcoming-location';
        const startLocationLabel = document.createElement('span');
        startLocationLabel.className = 'home-upcoming-location-label';
        startLocationLabel.textContent = 'Miejsce startu:';
        const startLocationValue = document.createElement('span');
        startLocationValue.className = 'home-upcoming-location-value';
        startLocationValue.textContent = service.miejsce_rozpoczecia || '-';
        startLocation.append(startLocationLabel, startLocationValue);
        const meta = document.createElement('div');
        meta.className = 'home-upcoming-meta';
        meta.textContent = `${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)} · ${service.firma || 'Brak firmy'} · ${service.uwagi_grafikowe || 'Bez uwagi'}`;
        main.append(name, startLocation, meta);
        const status = document.createElement('div');
        status.className = 'home-upcoming-status';
        if (bounds) {
            const remaining = bounds.start - now;
            if (remaining > 0 && remaining <= 4 * 60 * 60 * 1000) {
                status.textContent = 'ZA NIECAŁE 4 GODZ.';
            } else {
                status.textContent = 'PLANOWANA';
            }
        } else {
            status.textContent = 'PLANOWANA';
        }
        const action = document.createElement('button');
        action.type = 'button';
        action.className = 'home-upcoming-details';
        action.setAttribute('aria-label', `Rozwiń szczegóły służby ${service.nazwa_sluzby || ''}`);
        action.setAttribute('aria-expanded', 'false');
        action.innerHTML = '<span>Szczegóły</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
        const details = document.createElement('div');
        details.className = 'home-upcoming-details-panel';
        details.hidden = true;
        details.setAttribute('aria-live', 'polite');
        action.addEventListener('click', async () => {
            const isOpen = action.getAttribute('aria-expanded') === 'true';
            if (isOpen) {
                action.setAttribute('aria-expanded', 'false');
                action.setAttribute('aria-label', `Rozwiń szczegóły służby ${service.nazwa_sluzby || ''}`);
                action.innerHTML = '<span>Szczegóły</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
                details.hidden = true;
                item.classList.remove('home-upcoming-item-expanded');
                return;
            }

            action.setAttribute('aria-expanded', 'true');
            action.setAttribute('aria-label', `Zwiń szczegóły służby ${service.nazwa_sluzby || ''}`);
            action.innerHTML = '<span>Szczegóły</span><i class="fa-solid fa-chevron-up" aria-hidden="true"></i>';
            item.classList.add('home-upcoming-item-expanded');
            details.hidden = false;
            if (!details.dataset.loaded) {
                details.innerHTML = '<span class="text-body-secondary small">Ładowanie szczegółów...</span>';
                try {
                    const response = await fetch(`api/edytuj-sluzbe.php?id=${encodeURIComponent(service.id)}&timestamp=${Date.now()}`);
                    if (!response.ok) throw new Error('Nie udało się pobrać szczegółów.');
                    const data = await response.json();
                    details.dataset.loaded = 'true';
                    details.replaceChildren();
                    const entries = [
                        ['Miejsce rozpoczęcia', data.miejsce_rozpoczecia || '-'],
                        ['Miejsce zakończenia', data.miejsce_zakonczenia || '-'],
                        ['Numer taborowy', data.numer_taborowy || '-'],
                        ['Uwagi', data.uwagi || '-'],
                        ['Uwaga grafikowa', data.uwagi_grafikowe || '-'],
                    ];
                    entries.forEach(([labelText, value]) => {
                        const row = document.createElement('div');
                        row.className = 'home-upcoming-detail-row';
                        const label = document.createElement('span');
                        label.textContent = labelText;
                        const detail = document.createElement('strong');
                        detail.textContent = value;
                        row.append(label, detail);
                        details.appendChild(row);
                    });
                } catch {
                    details.innerHTML = '<span class="text-danger small">Nie udało się pobrać szczegółów służby.</span>';
                }
            }
        });
        status.appendChild(action);
        item.append(date, main, status, details);
        servicesBody.appendChild(item);
    });
};
setInterval(renderCurrentService, 30000);
setInterval(updateCurrentServiceCountdown, 1000);

const loadUpcomingServices = () => {
    dataState.showPanelLoading(servicesBody, 'Ładowanie najbliższych dni...');
    return fetch(`api/services.php?timestamp=${Date.now()}`)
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
        dataState.setBusy(servicesBody, false);
        currentServiceCandidates = services;
        renderCurrentService();
        renderedUpcomingServiceItems = null;
        renderUpcomingServices();
        if (services.length === 0) {
            renderHomeAlert('info', 'Twój grafik jest pusty. <a href="pages/dodaj-sluzbe.html" class="alert-link">Zaimportuj dane</a>, aby zobaczyć nadchodzące służby.');
        }
    })
    .catch(() => {
        dataState.showPanelError(servicesBody, 'Nie udało się pobrać służb.', loadUpcomingServices);
    });
};
loadUpcomingServices();

let defaultVehicleLoadError = null;
const loadDefaultVehicle = () => fetch(`api/pojazd-domyslny.php?timestamp=${Date.now()}`)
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
            defaultVehicleLoadError?.remove();
            defaultVehicleLoadError = null;
            return;
        }

        defaultVehicleLoadError?.remove();
        defaultVehicleLoadError = null;
        defaultVehicleData = data.vehicle;
        const vehicleName = [
            data.vehicle.code,
            [data.vehicle.brand, data.vehicle.model].filter(Boolean).join(' '),
        ].filter(Boolean).join(' - ');
        document.getElementById('default-vehicle-title').textContent = `Mój pojazd domyślny: ${vehicleName}`;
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
    .catch(() => {
        if (!defaultVehicleLoadError) {
            defaultVehicleLoadError = document.createElement('div');
            homeAlerts.appendChild(defaultVehicleLoadError);
        }
        dataState.showPanelError(defaultVehicleLoadError, 'Nie udało się pobrać danych pojazdu domyślnego.', loadDefaultVehicle);
    });
loadDefaultVehicle();

const currentMonth = new Date();
const currentMonthKey = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`;

const homeStatisticsBody = document.getElementById('statistics-body');
const loadHomeStatistics = () => {
    dataState.setBusy(homeStatisticsBody, true);
    return fetch(`api/statistics.php?month=${encodeURIComponent(currentMonthKey)}&timestamp=${Date.now()}`)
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
        dataState.setBusy(homeStatisticsBody, false);
        document.getElementById('summary-total-hours').textContent = statistics.monthly.total_hours;
        document.getElementById('summary-working-days').textContent = statistics.monthly.working_days;
        document.getElementById('summary-days-off').textContent = statistics.monthly.days_off;
        document.getElementById('summary-nearest-day-off').textContent = statistics.nearest_day_off;
    })
    .catch(() => {
        dataState.setBusy(homeStatisticsBody, false);
        ['summary-total-hours', 'summary-working-days', 'summary-days-off', 'summary-nearest-day-off']
            .forEach((id) => {
                document.getElementById(id).textContent = '—';
            });
    });
};
loadHomeStatistics();

const loadScheduleNotes = () => {
    dataState.showPanelLoading(scheduleNotes, 'Sprawdzanie grafiku...');
    return fetch(`api/grafik.php?timestamp=${Date.now()}`)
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
        dataState.setBusy(scheduleNotes, false);
        if (data.overlap_ids.length === 0) {
            scheduleNotes.className = 'text-body-secondary';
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
            item.textContent = `${formatServiceDate(service.Data)} - ${service.nazwa_sluzby} (${formatTime(service.godzina_rozpoczecia)}-${formatTime(service.godzina_zakoczenia)})`;
            list.appendChild(item);
        });
        scheduleNotes.appendChild(list);
    })
    .catch(() => {
        dataState.showPanelError(scheduleNotes, 'Nie udało się sprawdzić uwag do grafiku.', loadScheduleNotes);
    });
};
loadScheduleNotes();

const loadSharedService = () => {
    if (sharedServiceProgressTimer !== null) {
        clearInterval(sharedServiceProgressTimer);
        sharedServiceProgressTimer = null;
    }
    dataState.showPanelLoading(otherUsersService, 'Pobieranie udostępnionych służb...');
    return fetch(`api/shared-service.php?all_users=1&timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'pages/logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać udostępnionych służb.');
        }
        return response.json();
    })
    .then((services) => {
        if (!Array.isArray(services)) {
            throw new Error('Nieprawidłowa odpowiedź z udostępnionymi służbami.');
        }
        dataState.setBusy(otherUsersService, false);
        if (services.length === 0) {
            dataState.showPanelEmpty(otherUsersService, 'Brak udostępnionych najbliższych służb innych użytkowników.');
            return;
        }

        const includesVehicleCount = services.some(hasVehicleCount);
        const table = document.createElement('div');
        table.className = 'table-responsive home-shared-service-table-responsive';
        const headers = ['Osoba', 'Data', 'Nazwa służby'];
        if (includesVehicleCount) headers.push('Liczba pojazdów');
        headers.push('Godziny', 'Miejsce', 'Firma');
        const tableElement = document.createElement('table');
        tableElement.className = 'table table-dark table-striped align-middle mb-0';
        const tableHead = document.createElement('thead');
        const headerRow = document.createElement('tr');
        headers.forEach((header) => {
            const cell = document.createElement('th');
            cell.scope = 'col';
            cell.textContent = header;
            headerRow.appendChild(cell);
        });
        tableHead.appendChild(headerRow);
        tableElement.appendChild(tableHead);
        const tableBody = document.createElement('tbody');
        tableElement.appendChild(tableBody);
        table.appendChild(tableElement);
        const progressUpdates = [];
        services.forEach((service) => {
            const row = document.createElement('tr');
            tableBody.appendChild(row);
            if (Number(service.is_active) === 1) {
                row.classList.add('home-shared-service-active');
            }
            const person = `${service.imie || ''} ${service.nazwisko || ''}`.trim() || '-';
            const values = [
                ['person', 'Osoba', person],
                ['date', 'Data', formatServiceDate(service.Data)],
                ['service-name', 'Nazwa służby', service.nazwa_sluzby || '-'],
            ];
            if (includesVehicleCount) values.push(['vehicle-count', 'Liczba pojazdów', hasVehicleCount(service) ? service.liczba_pojazdow : '-']);
            values.push(
                ['hours', 'Godziny', `${formatTime(service.godzina_rozpoczecia)}-${formatTime(service.godzina_zakoczenia)}`],
                ['location', 'Miejsce', `${service.miejsce_rozpoczecia || '-'} - ${service.miejsce_zakonczenia || '-'}`],
                ['company', 'Firma', service.firma || '-'],
            );
            values.forEach(([field, label, value]) => {
                const cell = document.createElement('td');
                cell.textContent = value;
                cell.setAttribute('data-field', field);
                cell.setAttribute('data-label', label);
                if (field === 'vehicle-count' && !hasVehicleCount(service)) cell.classList.add('is-empty');
                row.appendChild(cell);
            });
            if (Number(service.is_active) !== 1) return;

            const progressRow = document.createElement('tr');
            progressRow.className = 'home-shared-service-active home-shared-service-progress-row';
            const progressCell = document.createElement('td');
            progressCell.colSpan = headers.length;
            progressCell.setAttribute('data-field', 'progress');
            progressCell.setAttribute('data-label', 'Postęp służby');

            const progress = document.createElement('div');
            progress.className = 'current-service-progress home-shared-service-progress';
            progress.setAttribute('role', 'progressbar');
            progress.setAttribute('aria-label', `Postęp udostępnionej służby: ${person}`);
            progress.setAttribute('aria-valuemin', '0');
            progress.setAttribute('aria-valuemax', '100');
            const progressFill = document.createElement('div');
            progress.appendChild(progressFill);
            progressCell.appendChild(progress);
            progressRow.appendChild(progressCell);
            tableBody.appendChild(progressRow);

            progressUpdates.push(() => {
                const bounds = parseServiceBounds(service);
                if (!bounds) return;
                const now = new Date();
                const percent = Math.min(100, Math.max(0, ((now - bounds.start) / (bounds.end - bounds.start)) * 100));
                progress.setAttribute('aria-valuenow', String(Math.round(percent)));
                progressFill.style.width = `${percent}%`;
            });
        });
        if (progressUpdates.length > 0) {
            const updateProgress = () => progressUpdates.forEach((update) => update());
            updateProgress();
            sharedServiceProgressTimer = setInterval(updateProgress, 30000);
        }
        otherUsersService.replaceChildren(table);
    })
    .catch((error) => {
        console.error('Nie udało się pobrać udostępnionych służb.', error);
        dataState.showPanelError(otherUsersService, 'Nie udało się pobrać udostępnionych służb.', loadSharedService);
    });
};
let sharedServiceProgressTimer = null;
loadSharedService();

const ztmAnnouncementsBody = document.getElementById('ztm-announcements-body');
const gaitAnnouncementsSection = document.getElementById('gait-announcements-section');
const gaitAnnouncementsBody = document.getElementById('gait-announcements-body');
const previousGaitAnnouncementsPage = document.getElementById('previous-gait-announcements-page');
const nextGaitAnnouncementsPage = document.getElementById('next-gait-announcements-page');
const gaitAnnouncementsPageInfo = document.getElementById('gait-announcements-page-info');

let gaitAnnouncements = [];
let gaitAnnouncementsPage = 1;
const gaitAnnouncementsPageSize = 10;

const loadZtmAnnouncements = () => {
    if (!ztmAnnouncementsBody) return Promise.resolve();
    dataState.showPanelLoading(ztmAnnouncementsBody, 'Ładowanie komunikatów ZTM...');
    return fetch('api/ztm-komunikaty.php?timestamp=' + Date.now())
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
        dataState.setBusy(ztmAnnouncementsBody, false);
        ztmAnnouncementsBody.replaceChildren();
        
        const ztmSection = document.getElementById('ztm-section');
        const gaitSection = document.getElementById('gait-announcements-section');
        const cities = data.cities || [];
        
        // If user has no supported cities (Gdańsk/Poznań), hide entire ZTM section
        if (!cities || cities.length === 0) {
            if (ztmSection) {
                ztmSection.style.display = 'none';
            }
            // Expand GAiT section to full width when ZTM is hidden
            if (gaitSection) {
                gaitSection.classList.add('col-xxl-12');
                gaitSection.classList.remove('col-xxl-6');
            }
            return;
        }
        
        // Show section if there are supported cities
        if (ztmSection) {
            ztmSection.style.display = '';
        }
        // Reset GAiT section to half width when ZTM is shown
        if (gaitSection) {
            gaitSection.classList.remove('col-xxl-12');
            gaitSection.classList.add('col-xxl-6');
        }
        
        if (!data.items || data.items.length === 0) {
            dataState.showPanelEmpty(ztmAnnouncementsBody, 'Brak komunikatów ZTM.');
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
            badge.textContent = item.city ? `ZTM ${item.city}` : 'ZTM';
            
            // Ustaw kolor badge'a w zależności od miasta
            if (item.city && item.city.toLowerCase() === 'gdańsk') {
                badge.className = 'badge text-bg-danger';
            } else if (item.city && item.city.toLowerCase() === 'poznań') {
                badge.className = 'badge text-white';
                badge.style.backgroundColor = '#0d6efd'; // Bootstrap blue
            } else {
                badge.className = 'badge text-bg-warning text-dark';
            }

            wrapper.appendChild(badge);
            link.appendChild(wrapper);
            ztmAnnouncementsBody.appendChild(link);
        });

        // Render ZTM links based on user's cities
        const ztmLinksContainer = document.getElementById('ztm-links');
        if (ztmLinksContainer) {
            ztmLinksContainer.replaceChildren();
            
            const cities = data.cities || [];
            console.log('ZTM Cities from API:', cities);
            
            const cityUrlMap = {
                'gdańsk': 'https://ztm.gda.pl/',
                'poznań': 'https://www.ztm.poznan.pl/',
            };
            
            cities.forEach((city) => {
                const cityLower = city.toLowerCase();
                console.log(`Processing city: "${city}" -> lowercase: "${cityLower}"`);
                
                let url = null;
                let displayName = null;
                
                // Match normalized city names regardless of encoding
                if (cityLower === 'gdańsk' || cityLower === 'gdansk' || cityLower.startsWith('gda')) {
                    url = cityUrlMap['gdańsk'];
                    displayName = 'Gdańsk';
                    console.log(`  -> Matched GDAŃSK`);
                } else if (cityLower === 'poznań' || cityLower === 'poznan' || cityLower.startsWith('pozn')) {
                    url = cityUrlMap['poznań'];
                    displayName = 'Poznań';
                    console.log(`  -> Matched POZNAŃ`);
                } else {
                    console.log(`  -> NO MATCH for "${city}"`);
                }
                
                if (url && displayName) {
                    const btn = document.createElement('a');
                    btn.href = url;
                    btn.target = '_blank';
                    btn.rel = 'noopener noreferrer';
                    btn.className = 'btn btn-outline-info btn-sm';
                    btn.textContent = `Oficjalna strona ZTM ${displayName} →`;
                    ztmLinksContainer.appendChild(btn);
                    console.log(`  -> Created button for ZTM ${displayName}`);
                }
            });
        }
    })
    .catch(() => {
        dataState.showPanelError(ztmAnnouncementsBody, 'Nie udało się pobrać komunikatów ZTM.', loadZtmAnnouncements);
    });
};
loadZtmAnnouncements();

const renderGaitAnnouncementsPage = () => {
    const totalPages = Math.max(1, Math.ceil(gaitAnnouncements.length / gaitAnnouncementsPageSize));
    gaitAnnouncementsPage = Math.min(gaitAnnouncementsPage, totalPages);
    dataState.setBusy(gaitAnnouncementsBody, false);
    gaitAnnouncementsBody.replaceChildren();

    if (gaitAnnouncements.length === 0) {
        dataState.showPanelEmpty(gaitAnnouncementsBody, 'Brak komunikatów GAiT. Zaimportuj grafik z GAiT, aby je pobrać.');
    } else {
        const pageAnnouncements = gaitAnnouncements.slice(
            (gaitAnnouncementsPage - 1) * gaitAnnouncementsPageSize,
            gaitAnnouncementsPage * gaitAnnouncementsPageSize
        );

        pageAnnouncements.forEach((announcement) => {
            const link = document.createElement('a');
            link.className = 'list-group-item list-group-item-action bg-body-secondary border-secondary text-light';
            if (announcement.file_url) {
                link.href = announcement.file_url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            } else {
                link.removeAttribute('href');
            }

            const wrapper = document.createElement('div');
            wrapper.className = 'd-flex justify-content-between align-items-start gap-3';

            const textWrap = document.createElement('div');
            textWrap.className = 'me-2';

            const date = document.createElement('small');
            date.className = 'text-body-secondary d-block';
            date.textContent = formatDate(announcement.date);

            const title = document.createElement('div');
            title.className = 'fw-semibold';
            title.textContent = announcement.name || '-';

            textWrap.append(date, title);
            wrapper.appendChild(textWrap);

            const badge = document.createElement('span');
            badge.className = 'badge text-bg-warning text-dark';
            badge.textContent = announcement.number ? `Nr ${announcement.number}` : 'GAiT';
            wrapper.appendChild(badge);

            link.appendChild(wrapper);
            gaitAnnouncementsBody.appendChild(link);
        });
    }

    gaitAnnouncementsPageInfo.textContent = `Strona ${gaitAnnouncementsPage} z ${totalPages}`;
    previousGaitAnnouncementsPage.disabled = gaitAnnouncementsPage <= 1;
    nextGaitAnnouncementsPage.disabled = gaitAnnouncementsPage >= totalPages;
};

if (previousGaitAnnouncementsPage) {
    previousGaitAnnouncementsPage.addEventListener('click', () => {
        if (gaitAnnouncementsPage > 1) {
            gaitAnnouncementsPage--;
            renderGaitAnnouncementsPage();
        }
    });
}

if (nextGaitAnnouncementsPage) {
    nextGaitAnnouncementsPage.addEventListener('click', () => {
        if (gaitAnnouncementsPage < Math.ceil(gaitAnnouncements.length / gaitAnnouncementsPageSize)) {
            gaitAnnouncementsPage++;
            renderGaitAnnouncementsPage();
        }
    });
}

const loadGaitAnnouncements = () => {
    if (!gaitAnnouncementsBody) return Promise.resolve();
    dataState.showPanelLoading(gaitAnnouncementsBody, 'Ładowanie komunikatów GAiT...');
    return fetch(`api/komunikaty.php?timestamp=${Date.now()}`)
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
            dataState.setBusy(gaitAnnouncementsBody, false);
            gaitAnnouncementsBody.replaceChildren();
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
        dataState.showPanelError(gaitAnnouncementsBody, 'Nie udało się pobrać komunikatów GAiT.', loadGaitAnnouncements);
        gaitAnnouncementsPageInfo.textContent = '';
        previousGaitAnnouncementsPage.disabled = true;
        nextGaitAnnouncementsPage.disabled = true;
    });
};
loadGaitAnnouncements();
