const scheduleBody = document.getElementById('schedule-body');
const scheduleResultsCount = document.getElementById('schedule-results-count');
const completedResultsCount = document.getElementById('completed-results-count');
const scheduleSearchClear = document.getElementById('schedule-search-clear');
const completedSearchClear = document.getElementById('completed-search-clear');
const dataState = window.graficonDataState;
const scheduleMessage = document.getElementById('schedule-message');
const completedServicesBody = document.getElementById('completed-services-body');
const deleteSelectedButton = document.getElementById('delete-selected');
const bulkCompanyName = document.getElementById('bulk-company-name');
const bulkCompanyApplyButton = document.getElementById('bulk-company-apply');
const selectedCount = document.getElementById('selected-count');
const selectAllSchedule = document.getElementById('select-all-schedule');
const selectAllCompleted = document.getElementById('select-all-completed');
const companyFilter = document.getElementById('company-filter');
const generatePdfButton = document.getElementById('generate-pdf');
document.getElementById('calendar-export-button')?.addEventListener('click', () => generatePdfButton?.click());
const previousCompletedPage = document.getElementById('previous-completed-page');
const nextCompletedPage = document.getElementById('next-completed-page');
const completedPageInfo = document.getElementById('completed-page-info');
const previousSchedulePage = document.getElementById('previous-schedule-page');
const nextSchedulePage = document.getElementById('next-schedule-page');
const schedulePageInfo = document.getElementById('schedule-page-info');
const pdfMonth = document.getElementById('pdf-month');
const completedServicesMonth = document.getElementById('completed-services-month');
const completedServicesAll = document.getElementById('completed-services-all');
const scheduleSearch = document.getElementById('schedule-search');
const completedSearch = document.getElementById('completed-search');
const scheduleSort = document.getElementById('schedule-sort');
const completedSort = document.getElementById('completed-sort');
const scheduleSortDirectionButton = document.getElementById('schedule-sort-direction');
const completedSortDirectionButton = document.getElementById('completed-sort-direction');
const restoreSelectPreference = (select, key) => {
    const savedValue = localStorage.getItem(key);
    if (savedValue && Array.from(select.options).some((option) => option.value === savedValue)) {
        select.value = savedValue;
    }
};
const setSortDirectionButton = (button, direction) => {
    button.dataset.direction = direction;
    const isAscending = direction === 'asc';
    const label = `Sortowanie ${isAscending ? 'rosnąco' : 'malejąco'}`;
    button.setAttribute('aria-label', `${label}. Kliknij, aby zmienić kierunek.`);
    button.title = label;
};
const formatServiceCount = (count) => {
    const remainder = count % 10;
    const isFew = remainder >= 2 && remainder <= 4 && (count % 100 < 12 || count % 100 > 14);
    return `${count} ${count === 1 ? 'służba' : isFew ? 'służby' : 'służb'}`;
};
const updateSearchClearButton = (input, button) => {
    button.classList.toggle('d-none', input.value.length === 0);
};
scheduleSearch.value = localStorage.getItem('graficon-schedule-search') || '';
restoreSelectPreference(scheduleSort, 'graficon-schedule-sort');
updateSearchClearButton(scheduleSearch, scheduleSearchClear);
setSortDirectionButton(
    scheduleSortDirectionButton,
    localStorage.getItem('graficon-schedule-sort-direction') === 'desc' ? 'desc' : 'asc'
);
if (completedSearch) {
    completedSearch.value = localStorage.getItem('graficon-completed-search') || '';
    restoreSelectPreference(completedSort, 'graficon-completed-sort');
    updateSearchClearButton(completedSearch, completedSearchClear);
    setSortDirectionButton(
        completedSortDirectionButton,
        localStorage.getItem('graficon-completed-sort-direction') === 'asc' ? 'asc' : 'desc'
    );
}
const formatTime = (value) => value ? value.slice(0, 5) : '-';
const formatServiceDate = (value) => {
    if (!value) return '-';
    const dateParts = String(value).slice(0, 10).split('-');
    if (dateParts.length !== 3) return value;
    const date = new Date(`${dateParts.join('-')}T12:00:00`);
    if (Number.isNaN(date.getTime())) return `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}`;
    const formattedDate = `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}`;
    const weekday = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' }).format(date);
    return `${formattedDate} (${weekday})`;
};
const renderServiceDate = (element, formattedDate) => {
    const match = String(formattedDate).match(/^(.*) \(([^()]*)\)$/);
    if (!match) {
        element.textContent = formattedDate;
        return;
    }
    const weekday = document.createElement('span');
    weekday.className = 'service-date-weekday';
    weekday.textContent = ` (${match[2]})`;
    element.replaceChildren(document.createTextNode(match[1]), weekday);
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
const parseServiceBounds = (service) => {
    if (!service.Data || !service.godzina_rozpoczecia || !service.godzina_zakoczenia) return null;
    const date = service.Data.slice(0, 10);
    const start = new Date(`${date}T${service.godzina_rozpoczecia.slice(0, 8)}`);
    const end = new Date(`${date}T${service.godzina_zakoczenia.slice(0, 8)}`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    if (end <= start) end.setDate(end.getDate() + 1);
    return { start, end };
};
const isServiceInProgress = (service, now) => {
    const bounds = parseServiceBounds(service);
    return bounds && bounds.start <= now && now < bounds.end;
};
const getUpcomingServiceCountdown = (service, now) => {
    const bounds = parseServiceBounds(service);
    if (!bounds || bounds.start <= now) return null;
    const remainingMilliseconds = bounds.start - now;
    if (remainingMilliseconds > 4 * 60 * 60 * 1000) return null;
    return bounds;
};
const formatRemainingTime = (end) => {
    const remainingSeconds = Math.max(0, Math.ceil((end - new Date()) / 1000));
    const hours = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(remainingSeconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
};
const searchServiceText = (service) => [
    service.Data,
    service.nazwa_sluzby,
    service.liczba_pojazdow,
    service.uwagi,
    service.uwagi_grafikowe,
    service.godzina_rozpoczecia,
    service.miejsce_rozpoczecia,
    service.godzina_zakoczenia,
    service.miejsce_zakonczenia,
    service.firma,
    service.numer_taborowy,
].map((value) => String(value ?? '')).join(' ').toLocaleLowerCase('pl-PL');
const sortServices = (services, sortKey, direction) => {
    if (sortKey === 'default') {
        return services;
    }
    const sortValues = {
        date: (service) => service.Data || '',
        name: (service) => service.nazwa_sluzby || '',
        start: (service) => formatTime(service.godzina_rozpoczecia),
        end: (service) => formatTime(service.godzina_zakoczenia),
        company: (service) => service.firma || '',
    };
    const getValue = sortValues[sortKey];
    if (!getValue) {
        return services;
    }
    const directionMultiplier = direction === 'desc' ? -1 : 1;
    return [...services].sort((first, second) => (
        String(getValue(first)).localeCompare(String(getValue(second)), 'pl', { numeric: true, sensitivity: 'base' })
        * directionMultiplier
    ));
};
const getFilteredScheduleServices = () => {
    const selectedCompany = companyFilter.value;
    const searchValue = scheduleSearch.value.trim().toLocaleLowerCase('pl-PL');
    const filtered = scheduleServices.filter((service) => (
        (!selectedCompany || service.firma === selectedCompany)
        && (!searchValue || searchServiceText(service).includes(searchValue))
    ));
    return sortServices(filtered, scheduleSort.value, scheduleSortDirectionButton.dataset.direction);
};
const getFilteredCompletedServices = () => {
    if (!completedServicesBody || !completedServicesAll || !completedServicesMonth || !completedSearch || !completedSort || !completedSortDirectionButton) {
        return [];
    }
    const selectedMonth = completedServicesAll.checked ? '' : completedServicesMonth.value;
    const selectedCompany = companyFilter.value;
    const searchValue = completedSearch.value.trim().toLocaleLowerCase('pl-PL');
    const filtered = completedServices.filter((service) => (
        (!selectedMonth || service.Data?.slice(0, 7) === selectedMonth)
        && (!selectedCompany || service.firma === selectedCompany)
        && (!searchValue || searchServiceText(service).includes(searchValue))
    ));
    return sortServices(filtered, completedSort.value, completedSortDirectionButton.dataset.direction);
};
const addPreviousTime = (cell, currentValue, previousValue, invertDifferenceColors = false) => {
    if (!previousValue || previousValue.slice(0, 5) === currentValue) return;
    const previous = document.createElement('del');
    previous.className = 'd-block text-danger';
    previous.textContent = formatTime(previousValue);
    const currentMinutes = Number(currentValue.slice(0, 2)) * 60 + Number(currentValue.slice(3, 5));
    const previousMinutes = Number(previousValue.slice(0, 2)) * 60 + Number(previousValue.slice(3, 5));
    let difference = currentMinutes - previousMinutes;
    if (difference > 720) difference -= 1440;
    if (difference < -720) difference += 1440;
    const change = document.createElement('span');
    const positiveDifferenceColor = invertDifferenceColors ? 'text-danger' : 'text-success';
    const negativeDifferenceColor = invertDifferenceColors ? 'text-success' : 'text-danger';
    change.className = difference > 0 ? positiveDifferenceColor : negativeDifferenceColor;
    change.textContent = ` (${difference > 0 ? '+' : ''}${difference} min)`;
    cell.appendChild(previous);
    cell.appendChild(change);
};
const result = new URLSearchParams(window.location.search).get('result');
const gaitOutdatedCount = Number(new URLSearchParams(window.location.search).get('gait_outdated') ?? 0);
const isOutdatedGaitService = (service) => {
    if ((service.firma || '').trim().toLowerCase() !== 'gait') {
        return false;
    }
    const start = new Date(`${service.Data}T${service.godzina_rozpoczecia}`);
    const end = new Date(`${service.Data}T${service.godzina_zakoczenia}`);
    if (end <= start) end.setDate(end.getDate() + 1);
    return end >= new Date();
};
const selectedIds = new Set();
const companies = new Set();
const calendarGrid = document.getElementById('calendar-grid');
const calendarTitle = document.getElementById('calendar-title');
const calendarWeekdays = document.getElementById('calendar-weekdays');
const calendarDayDetails = document.getElementById('calendar-day-details');
const calendarDayDetailsTitle = document.getElementById('calendar-day-details-title');
const calendarDayDetailsContent = document.getElementById('calendar-day-details-content');
const projectCalendarMessage = document.getElementById('project-calendar-message');
const mobileCalendarQuery = window.matchMedia('(max-width: 767.98px)');
const calendarViewButtons = document.querySelectorAll('[data-calendar-view]');
let calendarView = 'week';
let calendarDate = new Date();
let selectedCalendarDate = null;
let allServices = [];
let projectEntries = [];
let showProject = localStorage.getItem('graficon-show-project') !== '0';
const showProjectToggle = document.getElementById('show-project-toggle');
showProjectToggle.checked = showProject;
showProjectToggle.addEventListener('change', () => {
    showProject = showProjectToggle.checked;
    localStorage.setItem('graficon-show-project', showProject ? '1' : '0');
    renderCalendar();
});
const loadProjectEntries = () => {
    projectCalendarMessage.className = 'text-body-secondary small mt-2';
    projectCalendarMessage.textContent = 'Ładowanie projektu grafiku...';
    return fetch(`../api/projekt-grafiku.php?all=1&timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać projektu grafiku.');
        }
        return response.json();
    })
    .then((data) => {
        projectEntries = Array.isArray(data.entries) ? data.entries : [];
        projectCalendarMessage.className = 'd-none';
        if (scheduleLoaded) renderCalendar();
    })
    .catch(() => {
        dataState.showMessageError(
            projectCalendarMessage,
            'Nie udało się pobrać projektu grafiku.',
            loadProjectEntries
        );
    });
};
loadProjectEntries();
let completedServices = [];
let completedLoaded = false;
let completedPage = 1;
const completedPageSize = 10;
let scheduleServices = [];
let scheduleLoaded = false;
let schedulePage = 1;
const schedulePageSize = 10;
let scheduleOverlapIds = new Set();
let scheduleOutdatedIds = new Set();
let renderedActiveScheduleIds = new Set();
dataState.showTableLoading(scheduleBody, 11, 'Ładowanie nadchodzących służb...');
if (completedServicesBody) dataState.showTableLoading(completedServicesBody, 11, 'Ładowanie zakończonych służb...');
const serviceDetailsModal = new bootstrap.Modal(document.getElementById('service-details-modal'));
const serviceDetailsMessage = document.getElementById('service-details-message');
const serviceDetailsList = document.getElementById('service-details-list');
const serviceDetailsEdit = document.getElementById('service-details-edit');
const currentDate = new Date();
const currentMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
const savedCompletedMonth = localStorage.getItem('graficon-completed-month');
if (completedServicesMonth && completedServicesAll) {
    completedServicesMonth.value = savedCompletedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(savedCompletedMonth)
        ? savedCompletedMonth
        : currentMonth;
    completedServicesAll.checked = localStorage.getItem('graficon-completed-all') === '1';
    completedServicesMonth.disabled = completedServicesAll.checked;
}
pdfMonth.value = currentMonth;

generatePdfButton.addEventListener('click', async () => {
    const selectedMonth = `${calendarDate.getFullYear()}-${String(calendarDate.getMonth() + 1).padStart(2, '0')}`;
    if (pdfMonth) pdfMonth.value = selectedMonth;

    generatePdfButton.disabled = true;
    let exportContainer;
    try {
        const [upcomingResponse, completedResponse] = await Promise.all([
            fetch(`../api/grafik.php?timestamp=${Date.now()}`),
            fetch(`../api/przeszle-sluzby.php?timestamp=${Date.now()}`),
        ]);
        if (!upcomingResponse.ok || !completedResponse.ok) {
            throw new Error('Nie udało się pobrać wszystkich służb do eksportu.');
        }
        const [upcomingData, completedServices] = await Promise.all([
            upcomingResponse.json(),
            completedResponse.json(),
        ]);
        if (!Array.isArray(upcomingData.services) || !Array.isArray(completedServices)) {
            throw new Error('Otrzymano nieprawidłowe dane służb do eksportu.');
        }
        const servicesById = new Map(
            [...upcomingData.services, ...completedServices]
                .map((service) => [String(service.id), service])
        );
        const monthServices = [...servicesById.values()]
            .filter((service) => String(service.Data ?? '').slice(0, 7) === selectedMonth)
            .sort((first, second) => {
                const dateComparison = String(first.Data).localeCompare(String(second.Data));
                return dateComparison || String(first.godzina_rozpoczecia).localeCompare(String(second.godzina_rozpoczecia));
            });
        const monthDate = new Date(`${selectedMonth}-01T00:00:00`);
        const monthName = monthDate.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
        const monthNameCapitalized = monthName.charAt(0).toLocaleUpperCase('pl-PL') + monthName.slice(1);
        const userResponse = await fetch(`../api/ustawienia.php?timestamp=${Date.now()}`);
        if (!userResponse.ok) throw new Error('Nie udało się pobrać danych użytkownika.');
        const user = await userResponse.json();
        const userName = `${user.imie} ${user.nazwisko}`.trim();
        const fileMonth = monthName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
        const fileUser = userName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'graficon';

        exportContainer = document.createElement('div');
        exportContainer.style.cssText = 'box-sizing:border-box; width:1024px; height:620px; display:flex; flex-direction:column; overflow:hidden; padding:8px; background:#ffffff; color:#182125; font-family:Arial,sans-serif;';

        const header = document.createElement('div');
        header.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px; height:50px; flex:none; margin-bottom:5px; padding:5px 10px; border-radius:5px; background:#182125; color:#ffffff;';
        const logo = document.createElement('img');
        logo.src = '../assets/Logo.png';
        logo.alt = 'Graficon';
        logo.style.cssText = 'width:42px; height:42px; object-fit:contain; flex:none;';
        const heading = document.createElement('div');
        const title = document.createElement('h1');
        title.textContent = 'Grafik';
        title.style.cssText = 'margin:0 0 2px; font-size:17px; color:#b6f23a;';
        const monthHeading = document.createElement('div');
        monthHeading.textContent = `Na miesiąc ${monthNameCapitalized}`;
        monthHeading.style.cssText = 'font-size:11px; font-weight:700; color:#ffffff;';
        const subtitle = document.createElement('p');
        subtitle.textContent = `Dane użytkownika: ${userName || 'Użytkownik'} · Wygenerowano: ${new Date().toLocaleDateString('pl-PL')}`;
        subtitle.style.cssText = 'margin:3px 0 0; font-size:8px; color:#d8e0e3;';
        heading.append(title, monthHeading, subtitle);
        header.append(heading, logo);
        exportContainer.appendChild(header);

        const table = document.createElement('table');
        table.style.cssText = 'width:100%; table-layout:fixed; border-collapse:collapse; font-size:7px; flex:none;';
        const pdfHasVehicleCounts = monthServices.some(hasVehicleCount);
        const pdfColumns = [
            { label: 'Data', width: '9%', getValue: (service) => String(service.Data) },
            { label: 'Firma', width: '9%', getValue: (service) => service.firma || '-' },
            { label: 'Nazwa służby', width: '16%', getValue: (service) => service.nazwa_sluzby || '-' },
            ...(pdfHasVehicleCounts
                ? [{ label: 'Liczba pojazdów', width: '10%', getValue: (service) => hasVehicleCount(service) ? service.liczba_pojazdow : '' }]
                : []),
            { label: 'Początek', width: '9%', getValue: (service) => formatTime(service.godzina_rozpoczecia) },
            { label: 'Z punktu', width: '16%', getValue: (service) => service.miejsce_rozpoczecia || '-' },
            { label: 'Zakończenie', width: '9%', getValue: (service) => formatTime(service.godzina_zakoczenia) },
            { label: 'Czas', width: '7%', getValue: (service) => calculateServiceDuration(service) },
            { label: 'Do punktu', width: pdfHasVehicleCounts ? '15%' : '25%', getValue: (service) => service.miejsce_zakonczenia || '-' },
        ];
        const columnGroup = document.createElement('colgroup');
        pdfColumns.forEach(({ width }) => {
            const column = document.createElement('col');
            column.style.width = width;
            columnGroup.appendChild(column);
        });
        table.appendChild(columnGroup);
        const tableHead = document.createElement('thead');
        tableHead.style.display = 'table-header-group';
        const headerRow = document.createElement('tr');
        pdfColumns.forEach(({ label }) => {
            const cell = document.createElement('th');
            cell.textContent = label;
            cell.style.cssText = 'border:1px solid #263238; padding:2px 3px; background:#263238; color:#ffffff; text-align:left; vertical-align:middle; font-size:7px; overflow-wrap:anywhere;';
            headerRow.appendChild(cell);
        });
        tableHead.appendChild(headerRow);
        table.appendChild(tableHead);

        const body = document.createElement('tbody');
        const workingDates = new Set(monthServices.map((service) => String(service.Data).slice(0, 10)));
        const servicesByDate = monthServices.reduce((map, service) => {
            const dateKey = String(service.Data).slice(0, 10);
            if (!map.has(dateKey)) map.set(dateKey, []);
            map.get(dateKey).push(service);
            return map;
        }, new Map());
        const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
            const dateKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dateServices = servicesByDate.get(dateKey) || [];
            if (dateServices.length === 0) {
                const row = document.createElement('tr');
                row.style.background = '#fff7ed';
                const dateParts = dateKey.split('-');
                const dateCell = document.createElement('td');
                dateCell.textContent = `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}`;
                dateCell.style.cssText = 'border:1px solid #d6d9dc; padding:1.5px 3px; font-size:7px; font-weight:700; color:#8a5a00; vertical-align:middle;';
                row.appendChild(dateCell);
                const offCell = document.createElement('td');
                offCell.colSpan = pdfColumns.length - 1;
                offCell.textContent = 'DZIEŃ WOLNY';
                offCell.style.cssText = 'border:1px solid #d6d9dc; padding:1.5px 3px; text-align:center; font-size:7px; font-weight:700; color:#8a5a00; letter-spacing:0.04em; background:#fff7ed;';
                row.appendChild(offCell);
                body.appendChild(row);
                continue;
            }
            dateServices.forEach((service) => {
                const row = document.createElement('tr');
                row.style.background = body.children.length % 2 ? '#f5f7f8' : '#ffffff';
                const formattedDate = formatServiceDate(service.Data);
                pdfColumns.forEach(({ label, getValue }) => {
                    const cell = document.createElement('td');
                    cell.textContent = label === 'Data' ? formattedDate : getValue(service);
                    cell.style.cssText = 'border:1px solid #d6d9dc; padding:1.5px 3px; vertical-align:top; font-size:7px; line-height:1.05; overflow-wrap:anywhere;';
                    row.appendChild(cell);
                });
                body.appendChild(row);
            });
        }
        table.appendChild(body);
        exportContainer.appendChild(table);

        let totalSeconds = 0;
        monthServices.forEach((service) => {
            const bounds = parseServiceBounds(service);
            if (bounds) {
                totalSeconds += Math.max(0, Math.floor((bounds.end - bounds.start) / 1000));
            }
        });
        const totalHours = `${Math.floor(totalSeconds / 3600)} godz. ${Math.floor((totalSeconds % 3600) / 60)} min`;
        const workingDays = workingDates.size;
        const daysOff = Math.max(0, daysInMonth - workingDays);

        const summaryTitle = document.createElement('h2');
        summaryTitle.textContent = 'Podstawowe dane statystyczne';
        summaryTitle.style.cssText = 'margin:4px 0 3px; font-size:9px; flex:none; color:#182125;';
        exportContainer.appendChild(summaryTitle);
        const summaryCards = document.createElement('div');
        summaryCards.style.cssText = 'height:38px; display:grid; flex:none; grid-template-columns:repeat(3, 1fr); border:1px solid #263238; border-radius:5px; overflow:hidden; background:#ffffff;';
        [
            ['Godziny w miesiącu', totalHours],
            ['Dni pracujące', `${workingDays} dni`],
            ['Dni wolne', `${daysOff} dni`],
        ].forEach(([label, value], index) => {
            const card = document.createElement('div');
            card.style.cssText = `padding:4px 8px; background:${index % 2 ? '#f5f7f8' : '#ffffff'};${index > 0 ? 'border-left:1px solid #d6d9dc;' : ''}`;
            const cardLabel = document.createElement('div');
            cardLabel.textContent = label;
            cardLabel.style.cssText = 'font-size:9px; color:#495057;';
            const cardValue = document.createElement('strong');
            cardValue.textContent = value;
            cardValue.style.cssText = 'display:block; margin-top:5px; font-size:13px;';
            card.append(cardLabel, cardValue);
            summaryCards.append(card);
        });
        exportContainer.appendChild(summaryCards);
        document.body.appendChild(exportContainer);
        await html2pdf().set({
            margin: 5,
            filename: `${fileUser}_${fileMonth}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 1.5, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
            pagebreak: { mode: 'avoid-all' },
        }).from(exportContainer).save();
    } catch (error) {
        scheduleMessage.className = 'alert alert-danger';
        scheduleMessage.textContent = 'Nie udało się wygenerować pliku PDF.';
    } finally {
        exportContainer?.remove();
        generatePdfButton.disabled = false;
    }
});

const serviceLabel = (count) => {
    const lastDigit = count % 10;
    const isTeen = count % 100 >= 12 && count % 100 <= 14;
    if (count === 1) return 'służba';
    if (lastDigit >= 2 && lastDigit <= 4 && !isTeen) return 'służby';
    return 'służb';
};

const getHolidayDates = (year) => {
    const holidays = new Map();
    const addDate = (date, name) => {
        holidays.set(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, name);
    };

    [
        [1, 1, 'Nowy Rok'],
        [1, 6, 'Trzech Króli'],
        [5, 1, 'Święto Pracy'],
        [5, 3, 'Święto Narodowe Trzeciego Maja'],
        [8, 15, 'Wniebowzięcie Najświętszej Maryi Panny'],
        [11, 1, 'Wszystkich Świętych'],
        [11, 11, 'Dzień Niepodległości'],
        [12, 25, 'Boże Narodzenie'],
        [12, 26, 'Boże Narodzenie'],
    ].forEach(([month, day, name]) => addDate(new Date(year, month - 1, day), name));

    const computeEasterSunday = (targetYear) => {
        const a = targetYear % 19;
        const b = Math.floor(targetYear / 100);
        const c = targetYear % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(targetYear, month, day);
    };

    const easterSunday = computeEasterSunday(year);
    addDate(new Date(easterSunday.getFullYear(), easterSunday.getMonth(), easterSunday.getDate() - 2), 'Wielki Piątek');
    addDate(new Date(easterSunday.getFullYear(), easterSunday.getMonth(), easterSunday.getDate() + 1), 'Wielkanoc');
    addDate(new Date(easterSunday.getFullYear(), easterSunday.getMonth(), easterSunday.getDate() + 60), 'Boże Ciało');

    return holidays;
};

const formatCalendarDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const requestedCalendarDate = new URLSearchParams(window.location.search).get('date');
if (requestedCalendarDate) {
    const parsedCalendarDate = new Date(`${requestedCalendarDate}T00:00:00`);
    if (!Number.isNaN(parsedCalendarDate.getTime()) && formatCalendarDate(parsedCalendarDate) === requestedCalendarDate) {
        calendarDate = parsedCalendarDate;
        selectedCalendarDate = requestedCalendarDate;
    }
}
const getServicesByDate = () => allServices.reduce((dates, service) => {
    dates[service.Data] = dates[service.Data] || [];
    dates[service.Data].push(service);
    return dates;
}, {});
const getProjectByDate = () => (showProject ? projectEntries : []).reduce((dates, entry) => {
    dates[entry.service_date] = dates[entry.service_date] || [];
    dates[entry.service_date].push(entry);
    return dates;
}, {});
const appendProjectContents = (cell, entries) => {
    entries.slice(0, 2).forEach((entry) => {
        const line = document.createElement('small');
        line.className = 'calendar-day-project-entry';
        line.textContent = `✎ ${entry.note || `${entry.start_time}–${entry.end_time}`} · ${entry.company}`;
        line.title = `Projekt: ${entry.company} ${entry.start_time}–${entry.end_time}${entry.remarks ? ` — ${entry.remarks}` : ''}`;
        cell.appendChild(line);
    });
    if (entries.length > 2) {
        const more = document.createElement('small');
        more.className = 'calendar-day-project-entry';
        more.textContent = `✎ +${entries.length - 2} w projekcie`;
        cell.appendChild(more);
    }
};
const appendDayContents = (cell, date, services, holidayName, projected = []) => {
    const dayLabel = document.createElement('div');
    dayLabel.className = 'calendar-day-label';
    const dayNumber = document.createElement('span');
    dayNumber.textContent = date.getDate();
    dayLabel.appendChild(dayNumber);
    if (holidayName) {
        const holidayBadge = document.createElement('small');
        holidayBadge.className = 'calendar-day-holiday text-danger d-block';
        holidayBadge.textContent = holidayName;
        holidayBadge.setAttribute('aria-label', `Święto: ${holidayName}`);
        dayLabel.appendChild(holidayBadge);
    }
    cell.appendChild(dayLabel);

    if (services.length) {
        const count = document.createElement('small');
        count.className = 'calendar-day-meta d-block text-info';
        count.textContent = `${services.length} ${serviceLabel(services.length)}`;
        cell.appendChild(count);
        services.slice(0, 2).forEach((service) => {
            const name = document.createElement('small');
            name.className = 'calendar-day-service text-body-secondary';
            name.title = service.nazwa_sluzby;
            name.textContent = service.nazwa_sluzby;
            cell.appendChild(name);
        });
        if (services.length > 2) {
            const more = document.createElement('small');
            more.className = 'calendar-day-meta text-body-secondary';
            more.textContent = `+${services.length - 2} więcej`;
            cell.appendChild(more);
        }
    }
    appendProjectContents(cell, projected);
};
const renderCalendarDayDetails = (servicesByDate, projectByDate, holidayDates, selectedWeekRow) => {
    if (!selectedCalendarDate) {
        calendarDayDetails.classList.add('d-none');
        calendarDayDetailsContent.replaceChildren();
        document.getElementById('calendar-day-details-aside')?.appendChild(calendarDayDetails);
        return;
    }

    if (!mobileCalendarQuery.matches) {
        const aside = document.getElementById('calendar-day-details-aside');
        aside?.appendChild(calendarDayDetails);
        calendarDayDetails.classList.remove('d-none');
    } else if (!selectedWeekRow) {
        calendarDayDetails.classList.add('d-none');
        calendarDayDetailsContent.replaceChildren();
        document.getElementById('calendar-day-details-aside')?.appendChild(calendarDayDetails);
        return;
    } else {
        calendarDayDetails.classList.remove('d-none');
        document.getElementById('calendar-day-details-aside')?.appendChild(calendarDayDetails);
    }


    const date = new Date(`${selectedCalendarDate}T00:00:00`);
    const services = servicesByDate[selectedCalendarDate] || [];
    const projected = projectByDate[selectedCalendarDate] || [];
    const holidayName = holidayDates.get(selectedCalendarDate);
    calendarDayDetailsTitle.textContent = date.toLocaleDateString('pl-PL', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
    calendarDayDetailsContent.replaceChildren();

    if (holidayName) {
        const holiday = document.createElement('p');
        holiday.className = 'text-danger small mb-3';
        holiday.textContent = holidayName;
        calendarDayDetailsContent.appendChild(holiday);
    }

    if (services.length === 0 && projected.length === 0) {
        const emptyMessage = document.createElement('p');
        emptyMessage.className = 'text-body-secondary mb-0';
        emptyMessage.textContent = 'Brak służb w tym dniu.';
        calendarDayDetailsContent.appendChild(emptyMessage);
    } else {
        const list = document.createElement('div');
        list.className = 'd-flex flex-column gap-2';
        services.forEach((service) => {
            const item = document.createElement('div');
            item.className = 'border-bottom border-secondary pb-2';
            const name = document.createElement('div');
            name.className = 'fw-semibold text-break';
            name.textContent = service.nazwa_sluzby || 'Służba';
            const details = document.createElement('div');
            details.className = 'small text-body-secondary';
            details.textContent = `${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)} · ${service.firma || 'Brak firmy'}`;
            item.append(name, details);
            const showDetails = document.createElement('button');
            showDetails.type = 'button';
            showDetails.className = 'btn btn-outline-info btn-sm mt-2';
            showDetails.textContent = 'Pełne szczegóły';
            showDetails.addEventListener('click', () => showServiceDetails(service.id));
            item.appendChild(showDetails);
            list.appendChild(item);
        });
        projected.forEach((entry) => {
            const item = document.createElement('div');
            item.className = 'border-bottom border-secondary pb-2';
            const name = document.createElement('div');
            name.className = 'fw-semibold text-break';
            name.textContent = `Projekt · ${entry.note || `${entry.start_time}–${entry.end_time}`}`;
            const details = document.createElement('div');
            details.className = 'small text-body-secondary';
            details.textContent = [entry.company, entry.remarks].filter(Boolean).join(' · ');
            item.append(name, details);
            list.appendChild(item);
        });
        calendarDayDetailsContent.appendChild(list);
    }

    calendarDayDetails.classList.remove('d-none');
};
const createCalendarDay = (date, servicesByDate, holidayDates, projectByDate = {}) => {
    const dateKey = formatCalendarDate(date);
    const services = servicesByDate[dateKey] || [];
    const projected = projectByDate[dateKey] || [];
    const holidayName = holidayDates.get(dateKey);
    const todayKey = formatCalendarDate(new Date());
    const isToday = dateKey === todayKey;
    const isSaturday = date.getDay() === 6;
    const isRedDay = date.getDay() === 0 || Boolean(holidayName);
    const dayBorderClass = isRedDay ? 'border-danger' : isSaturday ? 'border-warning' : 'border-secondary';
    const cell = document.createElement('div');
    cell.className = `calendar-day border ${dayBorderClass}`;
    if (isToday) {
        cell.classList.add('calendar-day-today');
        cell.setAttribute('aria-current', 'date');
    }
    if (services.length) {
        cell.classList.add('calendar-day-has-services');
    }
    cell.dataset.date = dateKey;
    if (projected.length) {
        cell.classList.add('calendar-day-project');
    }

    const canSelectDay = true;
    if (canSelectDay) {
        cell.setAttribute('role', 'button');
        cell.setAttribute('tabindex', '0');
        if (mobileCalendarQuery.matches) {
            const isExpanded = selectedCalendarDate === dateKey;
            cell.setAttribute('aria-label', `${isExpanded ? 'Ukryj' : 'Pokaż'} plan dnia ${dateKey}`);
            cell.setAttribute('aria-controls', 'calendar-day-details');
            cell.setAttribute('aria-expanded', String(isExpanded));
            if (isExpanded) cell.classList.add('calendar-day-selected');
        } else {
            cell.setAttribute('aria-label', `Pokaż szczegóły służb z dnia ${dateKey}`);
            if (selectedCalendarDate === dateKey) cell.classList.add('calendar-day-selected');
        }
        const activateDay = (restoreFocus = false) => {
            if (mobileCalendarQuery.matches) {
                selectedCalendarDate = selectedCalendarDate === dateKey ? null : dateKey;
                renderCalendar();
                if (restoreFocus) calendarGrid.querySelector(`[data-date="${dateKey}"]`)?.focus();
            } else {
                selectedCalendarDate = dateKey;
                renderCalendar();
            }
        };
        cell.addEventListener('click', activateDay);
        cell.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activateDay(true);
            }
        });
    }
    appendDayContents(cell, date, services, holidayName, projected);
    return cell;
};
const renderCalendarList = (year, month) => {
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const uniqueServices = new Map();
    allServices
        .filter((service) => String(service.Data ?? '').slice(0, 7) === monthKey)
        .sort((first, second) => {
            const dateComparison = String(first.Data).localeCompare(String(second.Data));
            return dateComparison || String(first.godzina_rozpoczecia).localeCompare(String(second.godzina_rozpoczecia));
        })
        .forEach((service) => uniqueServices.set(String(service.id), service));

    calendarGrid.className = 'calendar-list d-flex flex-column gap-2';
    document.getElementById('calendar-weekdays').classList.add('d-none');
    document.querySelector('.calendar-layout').classList.add('calendar-layout-list');
    document.getElementById('calendar-day-details-aside').classList.add('d-none');
    calendarDayDetails.classList.add('d-none');
    calendarGrid.replaceChildren();

    if (uniqueServices.size === 0) {
        dataState.showPanelEmpty(calendarGrid, 'Brak służb w tym miesiącu.');
        return;
    }

    uniqueServices.forEach((service) => {
        const bounds = parseServiceBounds(service);
        const now = new Date();
        const isActive = bounds && bounds.start <= now && now < bounds.end;
        const upcomingBounds = getUpcomingServiceCountdown(service, now);
        const status = isActive ? 'Trwa' : upcomingBounds ? 'Za niecałe 4 godz.' : bounds && bounds.start > now ? 'Nadchodząca' : 'Zakończona';

        const item = document.createElement('article');
        item.className = 'calendar-list-item';
        if (upcomingBounds) item.classList.add('calendar-list-item-upcoming');
        if (isActive) item.classList.add('calendar-list-item-active');

        const date = document.createElement('div');
        date.className = 'calendar-list-date';
        renderServiceDate(date, formatServiceDate(service.Data));

        const main = document.createElement('div');
        const title = document.createElement('div');
        title.className = 'fw-semibold';
        title.textContent = service.nazwa_sluzby || 'Służba';
        const meta = document.createElement('div');
        meta.className = 'calendar-list-meta';
        meta.textContent = `${formatTime(service.godzina_rozpoczecia)}–${formatTime(service.godzina_zakoczenia)} · ${service.firma || 'Brak firmy'}`;
        const statusBadge = document.createElement('span');
        statusBadge.className = 'calendar-list-status';
        statusBadge.textContent = status;
        if (upcomingBounds) statusBadge.classList.add('calendar-list-status-upcoming');
        if (isActive) statusBadge.classList.add('calendar-list-status-active');
        main.append(title, meta, statusBadge);
        if (isActive && bounds) {
            const countdown = document.createElement('span');
            countdown.className = 'calendar-list-countdown';
            countdown.dataset.endTimestamp = String(bounds.end.getTime());
            countdown.textContent = `Do końca: ${formatRemainingTime(bounds.end)}`;
            main.appendChild(countdown);
        }
        if (upcomingBounds) {
            const countdown = document.createElement('span');
            countdown.className = 'calendar-list-countdown';
            countdown.dataset.startTimestamp = String(upcomingBounds.start.getTime());
            countdown.textContent = `Do rozpoczęcia: ${formatRemainingTime(upcomingBounds.start)}`;
            main.appendChild(countdown);
        }

        const location = document.createElement('div');
        location.className = 'calendar-list-location';
        location.textContent = `${service.miejsce_rozpoczecia || '-'} → ${service.miejsce_zakonczenia || '-'}`;

        const actions = document.createElement('div');
        actions.className = 'calendar-list-actions';
        const detailsButton = document.createElement('button');
        detailsButton.type = 'button';
        detailsButton.className = 'btn btn-sm btn-outline-info';
        detailsButton.textContent = 'Szczegóły';
        detailsButton.addEventListener('click', () => showServiceDetails(service.id));
        const editLink = document.createElement('a');
        editLink.className = 'btn btn-sm btn-outline-light';
        editLink.href = `edytuj-sluzbe.html?id=${encodeURIComponent(service.id)}`;
        editLink.textContent = 'Edytuj';
        actions.append(detailsButton, editLink);

        item.append(date, main, location, actions);
        calendarGrid.appendChild(item);
    });
};
const getTimelineBounds = (date, startTime, endTime) => {
    if (!date || !startTime || !endTime) return null;
    const dateKey = String(date).slice(0, 10);
    const start = new Date(`${dateKey}T${String(startTime).slice(0, 5)}:00`);
    const end = new Date(`${dateKey}T${String(endTime).slice(0, 5)}:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    if (end <= start) end.setDate(end.getDate() + 1);
    return { start, end };
};
const getTimelineDaySegment = (bounds, dayStart, dayEnd) => {
    if (!bounds || bounds.end <= dayStart || bounds.start >= dayEnd) return null;
    const getMinutes = (date) => date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
    const startMinute = bounds.start <= dayStart ? 0 : getMinutes(bounds.start);
    const endMinute = bounds.end >= dayEnd ? 1440 : getMinutes(bounds.end);
    return endMinute > startMinute ? { startMinute, endMinute } : null;
};
const formatTimelineTime = (minutes) => {
    const totalMinutes = Math.min(1440, Math.max(0, Math.floor(minutes)));
    return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
};
const updateTimelineNowIndicator = () => {
    const now = new Date();
    const todayKey = formatCalendarDate(now);
    const rows = calendarGrid.querySelectorAll('.calendar-timeline-day-row');
    let todayRow = null;
    rows.forEach((row) => {
        row.classList.toggle('calendar-timeline-day-today', row.dataset.date === todayKey);
        row.querySelector('.calendar-timeline-now')?.remove();
        if (row.dataset.date === todayKey) todayRow = row;
    });
    if (!todayRow) return;

    const currentMinute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const marker = document.createElement('span');
    marker.className = 'calendar-timeline-now';
    marker.setAttribute('role', 'img');
    marker.setAttribute('aria-label', `Aktualna godzina: ${formatTimelineTime(currentMinute)}`);
    marker.style.left = `${currentMinute / 1440 * 100}%`;
    todayRow.querySelector('.calendar-timeline-track')?.appendChild(marker);
};
const renderCalendarWeekTimeline = (startDate, servicesByDate, holidayDates, projectByDate) => {
    const layout = document.querySelector('.calendar-layout');
    const timeline = document.createElement('div');
    timeline.className = 'calendar-timeline';
    timeline.tabIndex = 0;
    timeline.setAttribute('role', 'region');
    timeline.setAttribute('aria-label', 'Widok tygodnia, godziny od 00:00 do 24:00');
    const inner = document.createElement('div');
    inner.className = 'calendar-timeline-inner';
    const header = document.createElement('div');
    header.className = 'calendar-timeline-header';
    const dayHeading = document.createElement('div');
    dayHeading.className = 'calendar-timeline-axis-label';
    dayHeading.textContent = 'Dzień';
    const axis = document.createElement('div');
    axis.className = 'calendar-timeline-axis';

    for (let hour = 0; hour <= 24; hour++) {
        const line = document.createElement('span');
        line.className = 'calendar-timeline-hour-line';
        if (hour % 3 !== 0) line.classList.add('calendar-timeline-hour-line-secondary');
        if (hour === 24) line.style.right = '0';
        else line.style.left = `${hour / 24 * 100}%`;
        line.setAttribute('aria-hidden', 'true');
        axis.appendChild(line);
        if (hour % 3 === 0) {
            const label = document.createElement('span');
            label.className = 'calendar-timeline-hour-label';
            if (hour % 6 !== 0) label.classList.add('calendar-timeline-hour-label-secondary');
            if (hour === 0) label.classList.add('calendar-timeline-hour-label-start');
            if (hour === 24) label.classList.add('calendar-timeline-hour-label-end');
            label.style.left = `${hour / 24 * 100}%`;
            label.textContent = hour === 24 ? '24:00' : `${String(hour).padStart(2, '0')}:00`;
            axis.appendChild(label);
        }
    }

    header.append(dayHeading, axis);
    inner.appendChild(header);
    const now = new Date();
    const todayKey = formatCalendarDate(now);
    const isCompactTimeline = mobileCalendarQuery.matches;
    const laneHeight = isCompactTimeline ? 26 : 31;
    const minimumTrackHeight = isCompactTimeline ? 46 : 58;

    for (let index = 0; index < 7; index++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + index);
        const dateKey = formatCalendarDate(date);
        const previousDate = new Date(date);
        previousDate.setDate(date.getDate() - 1);
        const previousDateKey = formatCalendarDate(previousDate);
        const dayStart = new Date(`${dateKey}T00:00:00`);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        const dayServices = [
            ...(servicesByDate[previousDateKey] || []),
            ...(servicesByDate[dateKey] || []),
        ];
        const projectedEntries = [
            ...(projectByDate[previousDateKey] || []),
            ...(projectByDate[dateKey] || []),
        ];
        const segments = [];

        dayServices.forEach((service) => {
            const bounds = parseServiceBounds(service);
            const segment = getTimelineDaySegment(bounds, dayStart, dayEnd);
            if (segment) segments.push({ ...segment, type: 'service', service, bounds });
        });
        projectedEntries.forEach((entry) => {
            const bounds = getTimelineBounds(entry.service_date, entry.start_time, entry.end_time);
            const segment = getTimelineDaySegment(bounds, dayStart, dayEnd);
            if (segment) segments.push({ ...segment, type: 'project', entry });
        });
        segments.sort((first, second) => (
            first.startMinute - second.startMinute || first.endMinute - second.endMinute
        ));

        const laneEndMinutes = [];
        segments.forEach((segment) => {
            let lane = laneEndMinutes.findIndex((endMinute) => endMinute <= segment.startMinute);
            if (lane === -1) {
                lane = laneEndMinutes.length;
                laneEndMinutes.push(segment.endMinute);
            } else {
                laneEndMinutes[lane] = segment.endMinute;
            }
            segment.lane = lane;
        });

        const dayRow = document.createElement('div');
        dayRow.className = 'calendar-timeline-day-row';
        if (dateKey === todayKey) dayRow.classList.add('calendar-timeline-day-today');
        if (date.getDay() === 0 || date.getDay() === 6) dayRow.classList.add('calendar-timeline-day-weekend');
        dayRow.dataset.date = dateKey;
        dayRow.setAttribute('role', 'group');
        dayRow.setAttribute('aria-label', date.toLocaleDateString('pl-PL', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        }));

        const dayLabel = document.createElement('button');
        dayLabel.type = 'button';
        dayLabel.className = 'calendar-timeline-day-label';
        dayLabel.setAttribute('aria-pressed', String(selectedCalendarDate === dateKey));
        dayLabel.setAttribute('aria-label', `Pokaż szczegóły służb z dnia ${dayRow.getAttribute('aria-label')}`);
        const weekday = document.createElement('span');
        weekday.className = 'calendar-timeline-day-weekday';
        weekday.textContent = date.toLocaleDateString('pl-PL', {
            weekday: isCompactTimeline ? 'short' : 'long',
        });
        const dayDate = document.createElement('span');
        dayDate.className = 'calendar-timeline-day-date';
        dayDate.textContent = date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
        dayLabel.append(weekday, dayDate);
        const holidayName = holidayDates.get(dateKey);
        if (holidayName) {
            const holiday = document.createElement('span');
            holiday.className = 'calendar-timeline-day-holiday';
            holiday.textContent = holidayName;
            dayLabel.appendChild(holiday);
        }

        const selectDay = () => {
            selectedCalendarDate = dateKey;
            renderCalendar();
        };
        dayLabel.addEventListener('click', selectDay);

        const track = document.createElement('div');
        track.className = 'calendar-timeline-track';
        track.setAttribute('aria-label', `Oś czasu dla dnia ${dayRow.getAttribute('aria-label')}`);
        track.style.height = `${Math.max(minimumTrackHeight, laneEndMinutes.length * laneHeight + (isCompactTimeline ? 20 : 14))}px`;
        for (let hour = 0; hour <= 24; hour++) {
            const line = document.createElement('span');
            line.className = 'calendar-timeline-hour-line';
            if (hour % 3 !== 0) line.classList.add('calendar-timeline-hour-line-secondary');
            if (hour === 24) line.style.right = '0';
            else line.style.left = `${hour / 24 * 100}%`;
            line.setAttribute('aria-hidden', 'true');
            track.appendChild(line);
        }
        if (segments.length === 0) {
            const empty = document.createElement('span');
            empty.className = 'calendar-timeline-empty';
            empty.textContent = 'Brak służb';
            track.appendChild(empty);
        }

        segments.forEach((segment) => {
            const isService = segment.type === 'service';
            const label = isService
                ? `${formatTimelineTime(segment.startMinute)}–${formatTimelineTime(segment.endMinute)} · ${segment.service.nazwa_sluzby || 'Służba'}`
                : `${formatTimelineTime(segment.startMinute)}–${formatTimelineTime(segment.endMinute)} · ${segment.entry.note || segment.entry.company || 'Projekt'}`;
            const bar = document.createElement(isService ? 'button' : 'div');
            if (isService) bar.type = 'button';
            bar.className = isService ? 'calendar-timeline-service' : 'calendar-timeline-project';
            if (isService && segment.bounds.start <= now && now < segment.bounds.end) {
                bar.classList.add('calendar-timeline-service-active');
            } else if (isService && segment.bounds.start > now) {
                bar.classList.add('calendar-timeline-service-upcoming');
            }
            bar.style.left = `${segment.startMinute / 1440 * 100}%`;
            bar.style.width = `${Math.min(100 - segment.startMinute / 1440 * 100, Math.max((segment.endMinute - segment.startMinute) / 1440 * 100, 0.6))}%`;
            bar.style.top = `${(isCompactTimeline ? 11 : 7) + segment.lane * laneHeight}px`;
            bar.textContent = label;
            bar.title = label;
            bar.setAttribute('aria-label', label);
            if (isService) {
                bar.addEventListener('click', (event) => {
                    event.stopPropagation();
                    selectedCalendarDate = String(segment.service.Data).slice(0, 10);
                    renderCalendar();
                });
            }
            track.appendChild(bar);
        });
        track.addEventListener('click', (event) => {
            if (!event.target.closest('.calendar-timeline-service')) selectDay();
        });
        dayRow.append(dayLabel, track);
        inner.appendChild(dayRow);
    }

    timeline.appendChild(inner);
    calendarGrid.replaceChildren(timeline);
    updateTimelineNowIndicator();
    calendarGrid.className = '';
    document.getElementById('calendar-weekdays').classList.add('d-none');
    layout.classList.remove('calendar-layout-list');
    layout.classList.add('calendar-layout-timeline');
};
const renderCalendar = () => {
    if (!scheduleLoaded) return;
    if (!selectedCalendarDate) {
        selectedCalendarDate = formatCalendarDate(new Date());
    }
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const monthName = calendarDate.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    const monthTitle = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    const servicesByDate = getServicesByDate();
    const projectByDate = getProjectByDate();
    const holidayDates = getHolidayDates(year);
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    if (pdfMonth) pdfMonth.value = monthKey;
    const view = calendarView;
    const layout = document.querySelector('.calendar-layout');
    calendarGrid.replaceChildren();
    if (view === 'list') {
        calendarTitle.textContent = monthTitle;
        layout.classList.remove('calendar-layout-timeline');
        layout.classList.add('calendar-layout-list');
        renderCalendarList(year, month);
        return;
    }
    calendarGrid.className = 'd-flex flex-column gap-1';
    document.getElementById('calendar-weekdays').classList.remove('d-none');
    layout.classList.remove('calendar-layout-list', 'calendar-layout-timeline');
    document.getElementById('calendar-day-details-aside').classList.remove('d-none');
    let startDate;
    let daysToRender;
    let firstDayOffset = 0;
    if (view === 'week') {
        startDate = new Date(calendarDate);
        startDate.setHours(0, 0, 0, 0);
        startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7));
        daysToRender = 7;
        const endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        calendarTitle.textContent = `${startDate.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })} – ${endDate.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}`;
        getHolidayDates(startDate.getFullYear()).forEach((name, date) => holidayDates.set(date, name));
        getHolidayDates(endDate.getFullYear()).forEach((name, date) => holidayDates.set(date, name));
        const selectedDate = new Date(`${selectedCalendarDate}T00:00:00`);
        const weekEndDate = new Date(endDate);
        weekEndDate.setHours(23, 59, 59, 999);
        if (selectedDate < startDate || selectedDate > weekEndDate) {
            selectedCalendarDate = formatCalendarDate(startDate);
        }
        renderCalendarWeekTimeline(startDate, servicesByDate, holidayDates, projectByDate);
        const selectedWeekRow = calendarGrid.querySelector(`[data-date="${selectedCalendarDate}"]`)?.parentElement;
        renderCalendarDayDetails(servicesByDate, projectByDate, holidayDates, selectedWeekRow);
        return;
    } else {
        startDate = new Date(year, month, 1);
        firstDayOffset = (startDate.getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        daysToRender = daysInMonth;
        calendarTitle.textContent = monthTitle;
        const selectedMonth = selectedCalendarDate.slice(0, 7);
        if (selectedMonth !== `${year}-${String(month + 1).padStart(2, '0')}`) {
            selectedCalendarDate = formatCalendarDate(startDate);
        }
    }

    const weekRows = [];
    const rowCount = Math.ceil((firstDayOffset + daysToRender) / 7);
    for (let index = 0; index < rowCount; index++) {
        const row = document.createElement('div');
        row.className = 'calendar-week-row d-grid gap-1';
        calendarGrid.appendChild(row);
        weekRows.push(row);
    }
    for (let index = 0; index < firstDayOffset; index++) {
        weekRows[0].appendChild(document.createElement('div'));
    }

    for (let index = 0; index < daysToRender; index++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + index);
        const rowIndex = Math.floor((firstDayOffset + index) / 7);
        weekRows[rowIndex].appendChild(createCalendarDay(date, servicesByDate, holidayDates, projectByDate));
    }
    const selectedWeekRow = selectedCalendarDate
        ? calendarGrid.querySelector(`[data-date="${selectedCalendarDate}"]`)?.parentElement
        : null;
    renderCalendarDayDetails(servicesByDate, projectByDate, holidayDates, selectedWeekRow);
};

const navigateCalendar = (direction) => {
    selectedCalendarDate = null;
    if (calendarView === 'week') {
        calendarDate.setDate(calendarDate.getDate() + direction * 7);
    } else {
        calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + direction, 1);
    }
    renderCalendar();
};
document.getElementById('previous-period').addEventListener('click', () => navigateCalendar(-1));
document.getElementById('next-period').addEventListener('click', () => navigateCalendar(1));
document.getElementById('today-period').addEventListener('click', () => {
    calendarDate = new Date();
    selectedCalendarDate = formatCalendarDate(calendarDate);
    renderCalendar();
});
calendarViewButtons.forEach((button) => {
    button.addEventListener('click', () => {
        calendarView = button.dataset.calendarView;
        selectedCalendarDate = null;
        calendarViewButtons.forEach((viewButton) => {
            const isActive = viewButton === button;
            viewButton.classList.toggle('active', isActive);
            viewButton.setAttribute('aria-pressed', String(isActive));
        });
        renderCalendar();
    });
});
mobileCalendarQuery.addEventListener('change', () => renderCalendar());
renderCalendar();

const addCompany = (company) => {
    if (!company || companies.has(company)) return;
    companies.add(company);
    const option = document.createElement('option');
    option.value = company;
    option.textContent = company;
    companyFilter.appendChild(option);
};

const restoreCompanyFilter = () => {
    const savedCompany = localStorage.getItem('graficon-company-filter');
    if (savedCompany && Array.from(companyFilter.options).some((option) => option.value === savedCompany)) {
        companyFilter.value = savedCompany;
    }
};

const applyTableFilters = () => {
    schedulePage = 1;
    completedPage = 1;
    const visibleServiceIds = new Set([
        ...getFilteredScheduleServices(),
        ...getFilteredCompletedServices(),
    ].map((service) => String(service.id)));
    Array.from(selectedIds).forEach((id) => {
        if (!visibleServiceIds.has(id)) selectedIds.delete(id);
    });
    updateSelectionState();
    renderSchedulePage();
    renderCompletedPage();
};

companyFilter.addEventListener('change', () => {
    localStorage.setItem('graficon-company-filter', companyFilter.value);
    applyTableFilters();
});
scheduleSearch.addEventListener('input', () => {
    localStorage.setItem('graficon-schedule-search', scheduleSearch.value);
    updateSearchClearButton(scheduleSearch, scheduleSearchClear);
    applyTableFilters();
});
scheduleSearchClear.addEventListener('click', () => {
    scheduleSearch.value = '';
    scheduleSearch.dispatchEvent(new Event('input', { bubbles: true }));
    scheduleSearch.focus();
});
if (completedSearch) {
    completedSearch.addEventListener('input', () => {
        localStorage.setItem('graficon-completed-search', completedSearch.value);
        updateSearchClearButton(completedSearch, completedSearchClear);
        applyTableFilters();
    });
}
if (completedSearchClear && completedSearch) {
    completedSearchClear.addEventListener('click', () => {
        completedSearch.value = '';
        completedSearch.dispatchEvent(new Event('input', { bubbles: true }));
        completedSearch.focus();
    });
}
scheduleSort.addEventListener('change', () => {
    localStorage.setItem('graficon-schedule-sort', scheduleSort.value);
    applyTableFilters();
});
if (completedSort) {
    completedSort.addEventListener('change', () => {
        localStorage.setItem('graficon-completed-sort', completedSort.value);
        applyTableFilters();
    });
}
scheduleSortDirectionButton.addEventListener('click', () => {
    const direction = scheduleSortDirectionButton.dataset.direction === 'asc' ? 'desc' : 'asc';
    setSortDirectionButton(scheduleSortDirectionButton, direction);
    localStorage.setItem('graficon-schedule-sort-direction', direction);
    applyTableFilters();
});
if (completedSortDirectionButton) {
    completedSortDirectionButton.addEventListener('click', () => {
        const direction = completedSortDirectionButton.dataset.direction === 'asc' ? 'desc' : 'asc';
        setSortDirectionButton(completedSortDirectionButton, direction);
        localStorage.setItem('graficon-completed-sort-direction', direction);
        applyTableFilters();
    });
}

const updateSelectionState = () => {
    const count = selectedIds.size;
    const canApplyBulkAction = count > 0 && count <= 500;
    deleteSelectedButton.disabled = !canApplyBulkAction;
    bulkCompanyName.disabled = !canApplyBulkAction;
    bulkCompanyApplyButton.disabled = !canApplyBulkAction;
    selectedCount.textContent = count === 0
        ? 'Nie zaznaczono służb'
        : count > 500
            ? `Zaznaczono: ${count} · Operacje zbiorcze obejmują maksymalnie 500 służb`
            : `Zaznaczono: ${count}`;
};

const updateSelectAllState = (container, selectAllCheckbox) => {
    const visibleCheckboxes = [...container.querySelectorAll('.service-checkbox')]
        .filter((checkbox) => !checkbox.closest('tr').hidden);
    const selectedVisible = visibleCheckboxes.filter((checkbox) => checkbox.checked).length;
    selectAllCheckbox.disabled = visibleCheckboxes.length === 0;
    selectAllCheckbox.checked = visibleCheckboxes.length > 0 && selectedVisible === visibleCheckboxes.length;
    selectAllCheckbox.indeterminate = selectedVisible > 0 && selectedVisible < visibleCheckboxes.length;
};

const addSelectionCheckbox = (row, service) => {
    const cell = document.createElement('td');
    cell.dataset.label = 'Zaznacz';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'form-check-input service-checkbox';
    checkbox.value = service.id;
    checkbox.checked = selectedIds.has(String(service.id));
    checkbox.setAttribute('aria-label', `Zaznacz służbę ${service.nazwa_sluzby}`);
    checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
            selectedIds.add(String(service.id));
        } else {
            selectedIds.delete(String(service.id));
        }
        updateSelectionState();
        updateSelectAllState(row.closest('tbody'), row.closest('tbody').id === 'schedule-body' ? selectAllSchedule : selectAllCompleted);
    });
    const selectionControl = document.createElement('label');
    selectionControl.className = 'service-selection-control';
    selectionControl.appendChild(checkbox);
    cell.appendChild(selectionControl);
    row.appendChild(cell);
};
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
const hasVehicleCount = (service) =>
    service.liczba_pojazdow !== null &&
    service.liczba_pojazdow !== undefined &&
    service.liczba_pojazdow !== '';

const selectAllRows = (container, selectAllCheckbox) => {
    const shouldSelect = selectAllCheckbox.checked;
    container.querySelectorAll('.service-checkbox').forEach((checkbox) => {
        if (checkbox.closest('tr').hidden) return;
        checkbox.checked = shouldSelect;
        checkbox.dispatchEvent(new Event('change'));
    });
    selectAllCheckbox.checked = shouldSelect;
    updateSelectAllState(container, selectAllCheckbox);
};

selectAllSchedule.addEventListener('change', () => selectAllRows(scheduleBody, selectAllSchedule));
if (selectAllCompleted) {
    selectAllCompleted.addEventListener('change', () => selectAllRows(completedServicesBody, selectAllCompleted));
}

deleteSelectedButton.addEventListener('click', async () => {
    if (!await window.graficonConfirm({
        title: 'Usuwanie służb',
        message: `Czy na pewno chcesz usunąć ${selectedIds.size} zaznaczonych służb? Tej czynności nie można cofnąć.`,
        confirmText: 'Usuń służby',
        confirmClass: 'btn-danger',
    })) {
        return;
    }

    const deletedIds = new Set(selectedIds);
    const body = new URLSearchParams();
    deletedIds.forEach((id) => body.append('ids[]', id));
    try {
        body.set('csrf_token', await window.graficonGetCsrfToken());
        const response = await fetch('../api/usun-sluzbe.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });
        if (!response.ok) throw new Error('Nie udało się usunąć zaznaczonych służb.');
    } catch (error) {
        console.error('Nie udało się usunąć zaznaczonych służb.', error);
        scheduleMessage.className = 'alert alert-danger';
        scheduleMessage.textContent = 'Nie udało się usunąć zaznaczonych służb.';
        return;
    }

    allServices = allServices.filter((service) => !deletedIds.has(String(service.id)));
    scheduleServices = scheduleServices.filter((service) => !deletedIds.has(String(service.id)));
    completedServices = completedServices.filter((service) => !deletedIds.has(String(service.id)));
    selectedIds.clear();
    applyTableFilters();
    renderCalendar();
    scheduleMessage.className = 'alert alert-success';
    scheduleMessage.textContent = 'Zaznaczone służby zostały usunięte.';
});

bulkCompanyApplyButton.addEventListener('click', async () => {
    const company = bulkCompanyName.value.trim();
    if (!company) {
        bulkCompanyName.setCustomValidity('Wpisz nazwę firmy.');
        bulkCompanyName.reportValidity();
        bulkCompanyName.addEventListener('input', () => bulkCompanyName.setCustomValidity(''), { once: true });
        return;
    }
    if (!await window.graficonConfirm({
        title: 'Zmiana firmy',
        message: `Zmienić firmę na „${company}” w ${selectedIds.size} zaznaczonych służbach?`,
        confirmText: 'Zmień firmę',
        confirmClass: 'btn-primary',
    })) {
        return;
    }

    const changedIds = new Set(selectedIds);
    const body = new URLSearchParams({ company });
    changedIds.forEach((id) => body.append('ids[]', id));
    bulkCompanyApplyButton.disabled = true;
    try {
        const response = await fetch('../api/zmien-firme-sluzb.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });
        if (!response.ok) throw new Error('Nie udało się zmienić firmy zaznaczonych służb.');
        allServices = allServices.map((service) => (
            changedIds.has(String(service.id)) ? { ...service, firma: company } : service
        ));
        scheduleServices = scheduleServices.map((service) => (
            changedIds.has(String(service.id)) ? { ...service, firma: company } : service
        ));
        completedServices = completedServices.map((service) => (
            changedIds.has(String(service.id)) ? { ...service, firma: company } : service
        ));
        addCompany(company);
        selectedIds.clear();
        bulkCompanyName.value = '';
        applyTableFilters();
        renderCalendar();
        scheduleMessage.className = 'alert alert-success';
        scheduleMessage.textContent = `Zmieniono firmę w ${changedIds.size} służbach.`;
    } catch (error) {
        console.error('Nie udało się zmienić firmy zaznaczonych służb.', error);
        scheduleMessage.className = 'alert alert-danger';
        scheduleMessage.textContent = 'Nie udało się zmienić firmy zaznaczonych służb.';
    } finally {
        updateSelectionState();
    }
});

const addCopyButton = (actionCell, service) => {
    if (hasVehicleCount(service)) return;
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'btn btn-sm btn-outline-info me-2';
    copyButton.textContent = 'Kopiuj';
    copyButton.setAttribute('aria-label', `Skopiuj służbę ${service.nazwa_sluzby}`);
    copyButton.addEventListener('click', async () => {
        copyButton.disabled = true;
        try {
            const response = await fetch(`../api/edytuj-sluzbe.php?id=${encodeURIComponent(service.id)}`);
            if (!response.ok) throw new Error('Nie udało się pobrać szczegółów służby.');
            const details = await response.json();
            sessionStorage.setItem('graficon-service-copy', JSON.stringify({
                date: String(details.Data || ''),
                'service-name': String(details.nazwa_sluzby || ''),
                'start-time': formatTime(details.godzina_rozpoczecia) === '-' ? '' : formatTime(details.godzina_rozpoczecia),
                'start-place': String(details.miejsce_rozpoczecia || ''),
                'end-time': formatTime(details.godzina_zakoczenia) === '-' ? '' : formatTime(details.godzina_zakoczenia),
                'end-place': String(details.miejsce_zakonczenia || ''),
                company: String(details.firma || ''),
                notes: String(details.uwagi || ''),
            }));
            window.location.href = 'dodaj-sluzbe.html?copy=1';
        } catch (error) {
            console.error('Nie udało się przygotować kopii służby.', error);
            scheduleMessage.className = 'alert alert-danger';
            scheduleMessage.textContent = 'Nie udało się skopiować służby.';
            copyButton.disabled = false;
        }
    });
    actionCell.appendChild(copyButton);
};

const addDeleteButton = (actionCell, service, row) => {
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn-sm btn-outline-danger ms-1';
    deleteButton.textContent = 'Usuń';
    deleteButton.addEventListener('click', async () => {
        if (!await window.graficonConfirm({
            title: 'Usuwanie służby',
            message: 'Czy na pewno chcesz usunąć tę służbę? Tej czynności nie można cofnąć.',
            confirmText: 'Usuń służbę',
            confirmClass: 'btn-danger',
        })) {
            return;
        }

        deleteButton.disabled = true;
        try {
            const body = new URLSearchParams({ id: service.id, csrf_token: await window.graficonGetCsrfToken() });
            const response = await fetch('../api/usun-sluzbe.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body,
            });
            if (!response.ok) throw new Error('Nie udało się usunąć służby.');
        } catch (error) {
            console.error('Nie udało się usunąć służby.', error);
            scheduleMessage.className = 'alert alert-danger';
            scheduleMessage.textContent = 'Nie udało się usunąć służby.';
            deleteButton.disabled = false;
            return;
        }

        const isCompletedService = row.parentElement === completedServicesBody;
        allServices = allServices.filter((item) => String(item.id) !== String(service.id));
        scheduleServices = scheduleServices.filter((item) => String(item.id) !== String(service.id));
        if (isCompletedService) {
            completedServices = completedServices.filter((item) => String(item.id) !== String(service.id));
        }
        selectedIds.delete(String(service.id));
        applyTableFilters();
        renderCalendar();
        scheduleMessage.className = 'alert alert-success';
        scheduleMessage.textContent = 'Służba została usunięta.';
    });
    actionCell.appendChild(deleteButton);
};

const showServiceDetails = async (serviceIds) => {
    const ids = Array.isArray(serviceIds) ? serviceIds : [serviceIds];
    serviceDetailsMessage.textContent = 'Pobieranie szczegółów...';
    serviceDetailsList.replaceChildren();
    serviceDetailsEdit.href = `edytuj-sluzbe.html?id=${encodeURIComponent(ids[0])}`;
    serviceDetailsModal.show();
    try {
        const services = await Promise.all(ids.map(async (serviceId) => {
            const response = await fetch(`../api/edytuj-sluzbe.php?id=${encodeURIComponent(serviceId)}`);
            if (!response.ok) throw new Error('Nie udało się pobrać szczegółów.');
            return response.json();
        }));
        serviceDetailsMessage.textContent = '';
        const modalTime = (currentValue, previousValue) => {
            const wrapper = document.createElement('div');
            wrapper.textContent = currentValue || '-';
            if (previousValue && previousValue.slice(0, 5) !== currentValue) {
                const previous = document.createElement('del');
                previous.className = 'd-block text-danger';
                previous.textContent = previousValue.slice(0, 5);
                const currentMinutes = Number(currentValue.slice(0, 2)) * 60 + Number(currentValue.slice(3, 5));
                const previousMinutes = Number(previousValue.slice(0, 2)) * 60 + Number(previousValue.slice(3, 5));
                let difference = currentMinutes - previousMinutes;
                if (difference > 720) difference -= 1440;
                if (difference < -720) difference += 1440;
                const change = document.createElement('span');
                change.className = difference > 0 ? 'text-success' : 'text-danger';
                change.textContent = ` (${difference > 0 ? '+' : ''}${difference} min)`;
                wrapper.appendChild(previous);
                wrapper.appendChild(change);
            }
            return wrapper;
        };

        services.forEach((service, index) => {
            const heading = document.createElement('div');
            heading.className = `col-12 h6 ${index > 0 ? 'border-top border-secondary pt-3 mt-3' : ''}`;
            heading.textContent = `Służba ${index + 1}: ${service.nazwa_sluzby || '-'}`;
            serviceDetailsList.appendChild(heading);

            if (Number(service.gait_nieaktualna) === 1 && isOutdatedGaitService(service)) {
                const outdatedWarning = document.createElement('div');
                outdatedWarning.className = 'col-12';
                outdatedWarning.innerHTML = '<div class="alert alert-danger py-2 mb-2 small">Ta służba jest już nieaktualna — nie występuje w podziałach GAiT.</div>';
                serviceDetailsList.appendChild(outdatedWarning);
            }

            const detailRows = [
                ['Data', formatServiceDate(service.Data)],
                ['Nazwa służby', service.nazwa_sluzby],
                ['Godzina rozpoczęcia', formatTime(service.godzina_rozpoczecia), service.poprzednia_godzina_rozpoczecia],
                ['Miejsce rozpoczęcia', service.miejsce_rozpoczecia],
                ['Godzina zakończenia', formatTime(service.godzina_zakoczenia), service.poprzednia_godzina_zakoczenia],
                ['Miejsce zakończenia', service.miejsce_zakonczenia],
                ['Firma', service.firma],
                ['Numer taborowy', service.numer_taborowy || '-'],
                ['Uwagi', service.uwagi || '-'],
                ['Uwaga grafikowa', service.uwagi_grafikowe || '-'],
            ];
            if (hasVehicleCount(service)) {
                detailRows.splice(2, 0, ['Liczba pojazdów', service.liczba_pojazdow]);
            }
            if (service.gait_ostatnia_aktualizacja) {
                detailRows.push(['Ostatnia aktualizacja z GAiT', new Date(service.gait_ostatnia_aktualizacja.replace(' ', 'T')).toLocaleString('pl-PL')]);
            }

            detailRows.forEach(([labelText, valueText, previousValue]) => {
                const label = document.createElement('dt');
                label.className = 'col-sm-5 text-body-secondary';
                label.textContent = labelText;
                const value = document.createElement('dd');
                value.className = 'col-sm-7';
                if (previousValue) {
                    value.appendChild(modalTime(valueText, previousValue));
                } else {
                    value.textContent = valueText || '-';
                }
                serviceDetailsList.append(label, value);
            });
        });
    } catch (error) {
        serviceDetailsMessage.textContent = 'Nie udało się pobrać szczegółów służby.';
    }
};

const renderSchedulePage = () => {
    if (!scheduleLoaded) return;
    const now = new Date();
    renderedActiveScheduleIds = new Set(
        scheduleServices
            .filter((service) => isServiceInProgress(service, now))
            .map((service) => String(service.id))
    );
    const filteredServices = getFilteredScheduleServices();
    scheduleResultsCount.textContent = `Wyniki: ${formatServiceCount(filteredServices.length)}`;
    const totalPages = Math.max(1, Math.ceil(filteredServices.length / schedulePageSize));
    schedulePage = Math.min(schedulePage, totalPages);
    dataState.setBusy(scheduleBody, false);
    scheduleBody.replaceChildren();

    if (filteredServices.length === 0) {
        const hasCriteria = scheduleSearch.value.trim() || companyFilter.value;
        dataState.showTableEmpty(
            scheduleBody,
            11,
            hasCriteria ? 'Brak służb pasujących do wybranych kryteriów.' : 'Brak najbliższych służb.'
        );
    } else {
            filteredServices.slice((schedulePage - 1) * schedulePageSize, schedulePage * schedulePageSize).forEach((service) => {
            const row = document.createElement('tr');
            row.dataset.company = service.firma || '';
            row.dataset.serviceId = String(service.id);
            addCompany(service.firma);
            addSelectionCheckbox(row, service);
            if (scheduleOutdatedIds.has(service.id)) row.classList.add('table-danger');
            else if (scheduleOverlapIds.has(service.id)) row.classList.add('table-warning');
            const bounds = parseServiceBounds(service);
            const isInProgress = bounds && bounds.start <= now && now < bounds.end;
            const upcomingBounds = getUpcomingServiceCountdown(service, now);
            if (isInProgress) row.classList.add('service-in-progress');
            if (upcomingBounds) row.classList.add('service-upcoming');
            [formatServiceDate(service.Data), service.nazwa_sluzby, hasVehicleCount(service) ? service.liczba_pojazdow : '', service.uwagi_grafikowe || '-', formatTime(service.godzina_rozpoczecia), service.miejsce_rozpoczecia || '-', formatTime(service.godzina_zakoczenia), calculateServiceDuration(service), service.miejsce_zakonczenia || '-', service.firma || '-'].forEach((value, index) => {
                const cell = document.createElement('td');
                cell.dataset.label = serviceColumnLabels[index];
                if (index === 2 && !hasVehicleCount(service)) cell.classList.add('mobile-hide');
                if (index === 0) {
                    renderServiceDate(cell, value);
                } else if (index === 1) {
                    cell.classList.add('service-name-cell');
                    const serviceName = document.createElement('span');
                    serviceName.className = 'service-name-title';
                    serviceName.textContent = value;
                    cell.appendChild(serviceName);
                    if (isInProgress && bounds) {
                        const countdown = document.createElement('span');
                        countdown.className = 'service-countdown';
                        countdown.dataset.endTimestamp = String(bounds.end.getTime());
                        countdown.textContent = `Do końca: ${formatRemainingTime(bounds.end)}`;
                        cell.appendChild(countdown);
                    }
                    if (upcomingBounds) {
                        const countdown = document.createElement('span');
                        countdown.className = 'service-countdown service-countdown-upcoming';
                        countdown.dataset.startTimestamp = String(upcomingBounds.start.getTime());
                        countdown.textContent = `Do rozpoczęcia: ${formatRemainingTime(upcomingBounds.start)}`;
                        cell.appendChild(countdown);
                    }
                } else {
                    cell.textContent = value;
                }
                if (index === 4) addPreviousTime(cell, value, service.poprzednia_godzina_rozpoczecia);
                if (index === 6) addPreviousTime(cell, value, service.poprzednia_godzina_zakoczenia);
                row.appendChild(cell);
            });
            const actionCell = document.createElement('td');
            actionCell.dataset.label = 'Akcje';
            addCopyButton(actionCell, service);
            const editLink = document.createElement('a');
            editLink.className = scheduleOverlapIds.has(service.id) ? 'btn btn-sm btn-warning' : 'btn btn-sm btn-outline-light';
            editLink.href = `edytuj-sluzbe.html?id=${encodeURIComponent(service.id)}`;
            editLink.textContent = 'Edytuj';
            actionCell.appendChild(editLink);
            addDeleteButton(actionCell, service, row);
            row.appendChild(actionCell);
            scheduleBody.appendChild(row);
        });
    }
    schedulePageInfo.textContent = `Strona ${schedulePage} z ${totalPages}`;
    previousSchedulePage.disabled = schedulePage <= 1;
    nextSchedulePage.disabled = schedulePage >= totalPages;
    selectAllSchedule.checked = false;
    selectAllSchedule.indeterminate = false;
    updateSelectAllState(scheduleBody, selectAllSchedule);
};

const updateLiveScheduleIndicators = () => {
    if (!scheduleLoaded) return;
    const now = new Date();
    const activeIds = new Set(
        scheduleServices
            .filter((service) => isServiceInProgress(service, now))
            .map((service) => String(service.id))
    );
    const activeStateChanged = activeIds.size !== renderedActiveScheduleIds.size
        || [...activeIds].some((id) => !renderedActiveScheduleIds.has(id));
    if (activeStateChanged) {
        renderSchedulePage();
        return;
    }

    scheduleBody.querySelectorAll('.service-countdown[data-end-timestamp]').forEach((countdown) => {
        countdown.textContent = `Do końca: ${formatRemainingTime(new Date(Number(countdown.dataset.endTimestamp)))}`;
    });
    scheduleBody.querySelectorAll('.service-countdown[data-start-timestamp]').forEach((countdown) => {
        countdown.textContent = `Do rozpoczęcia: ${formatRemainingTime(new Date(Number(countdown.dataset.startTimestamp)))}`;
    });
    document.querySelectorAll('.calendar-list-countdown[data-start-timestamp]').forEach((countdown) => {
        countdown.textContent = `Do rozpoczęcia: ${formatRemainingTime(new Date(Number(countdown.dataset.startTimestamp)))}`;
    });
    document.querySelectorAll('.calendar-list-countdown[data-end-timestamp]').forEach((countdown) => {
        countdown.textContent = `Do końca: ${formatRemainingTime(new Date(Number(countdown.dataset.endTimestamp)))}`;
    });
};
setInterval(updateLiveScheduleIndicators, 1000);
setInterval(updateTimelineNowIndicator, 60_000);

previousSchedulePage.addEventListener('click', () => {
    if (schedulePage > 1) {
        schedulePage--;
        renderSchedulePage();
    }
});
nextSchedulePage.addEventListener('click', () => {
    const totalPages = Math.ceil(getFilteredScheduleServices().length / schedulePageSize);
    if (schedulePage < totalPages) {
        schedulePage++;
        renderSchedulePage();
    }
});

if (result === 'updated') {
    scheduleMessage.className = 'alert alert-success';
    scheduleMessage.textContent = 'Służba została zaktualizowana.';
    const editedServiceId = new URLSearchParams(window.location.search).get('edited_id');
    if (editedServiceId) {
        window.graficonDrafts.clear(`graficon-service-draft:${editedServiceId}`);
    }
}

const loadScheduleServices = () => {
    scheduleLoaded = false;
    scheduleServices = [];
    dataState.showTableLoading(scheduleBody, 11, 'Ładowanie nadchodzących służb...');
    dataState.showPanelLoading(calendarGrid, 'Ładowanie grafiku...');
    return Promise.all([
        fetch(`../api/grafik.php?timestamp=${Date.now()}`),
        fetch(`../api/przeszle-sluzby.php?timestamp=${Date.now()}`),
    ])
    .then(async ([scheduleResponse, completedResponse]) => {
        if (scheduleResponse.status === 401 || completedResponse.status === 401) {
            window.location.href = 'logowanie.html';
            throw new Error('Wymagane logowanie.');
        }
        if (!scheduleResponse.ok || !completedResponse.ok) {
            throw new Error('Nie udało się pobrać grafiku.');
        }
        const [data, completedServicesData] = await Promise.all([
            scheduleResponse.json(),
            completedResponse.json(),
        ]);
        if (!Array.isArray(completedServicesData)) {
            throw new Error('Nie udało się pobrać zakończonych służb.');
        }
        const services = data.services;
        const uniqueCalendarServices = new Map();
        [...services, ...completedServicesData].forEach((service) => {
            uniqueCalendarServices.set(String(service.id), service);
        });
        allServices = [...uniqueCalendarServices.values()];
        scheduleServices = services;
        scheduleLoaded = true;
        dataState.setBusy(calendarGrid, false);
        services.forEach((service) => addCompany(service.firma));
        restoreCompanyFilter();
        scheduleOverlapIds = new Set(data.overlap_ids);
        scheduleOutdatedIds = new Set(services
            .filter((service) => Number(service.gait_nieaktualna) === 1 && isOutdatedGaitService(service))
            .map((service) => service.id));
        renderCalendar();

        if (data.gait_last_sync) {
            const syncDate = new Date(data.gait_last_sync.replace(' ', 'T'));
            const syncInfo = document.getElementById('gait-last-sync');
            syncInfo.textContent = `Ostatnia aktualizacja danych z GAiT: ${syncDate.toLocaleString('pl-PL')}`;
            syncInfo.classList.remove('d-none');
        }

        if (scheduleOutdatedIds.size > 0) {
            scheduleMessage.className = 'alert alert-danger';
            scheduleMessage.textContent = scheduleOutdatedIds.size === 1
                ? 'Jedna służba jest już nieaktualna — nie występuje w podziałach GAiT. Sprawdź wyróżniony na czerwono wiersz.'
                : `${scheduleOutdatedIds.size} służby są już nieaktualne — nie występują w podziałach GAiT. Sprawdź wyróżnione na czerwono wiersze.`;
        } else if (gaitOutdatedCount > 0) {
            scheduleMessage.className = 'alert alert-danger';
            scheduleMessage.textContent = gaitOutdatedCount === 1
                ? 'Jedna służba jest już nieaktualna — nie występuje w podziałach GAiT. Sprawdź wyróżniony na czerwono wiersz.'
                : `${gaitOutdatedCount} służby są już nieaktualne — nie występują w podziałach GAiT. Sprawdź wyróżnione na czerwono wiersze.`;
        } else if (scheduleOverlapIds.size > 0) {
            scheduleMessage.className = 'alert alert-warning';
            scheduleMessage.textContent = 'Niektóre dodane służby nakładają się czasowo. Sprawdź wyróżnione wiersze.';
        }
        applyTableFilters();
    })
    .catch(() => {
        dataState.showTableError(scheduleBody, 11, 'Nie udało się pobrać grafiku.', loadScheduleServices);
        dataState.showPanelError(calendarGrid, 'Nie udało się pobrać grafiku.', loadScheduleServices);
    });
};
loadScheduleServices();

const renderCompletedPage = () => {
    if (!completedLoaded || !completedServicesBody || !completedResultsCount || !completedPageInfo || !previousCompletedPage || !nextCompletedPage || !selectAllCompleted) return;
    const filteredCompletedServices = getFilteredCompletedServices();
    completedResultsCount.textContent = `Wyniki: ${formatServiceCount(filteredCompletedServices.length)}`;
    const totalPages = Math.max(1, Math.ceil(filteredCompletedServices.length / completedPageSize));
    completedPage = Math.min(completedPage, totalPages);
    dataState.setBusy(completedServicesBody, false);
    completedServicesBody.replaceChildren();
    if (filteredCompletedServices.length === 0) {
        const hasCriteria = completedSearch.value.trim() || companyFilter.value || completedServicesAll.checked;
        dataState.showTableEmpty(
            completedServicesBody,
            11,
            hasCriteria ? 'Brak zakończonych służb pasujących do wybranych kryteriów.' : 'Brak zakończonych służb w wybranym okresie.'
        );
    } else {
        const pageServices = filteredCompletedServices.slice((completedPage - 1) * completedPageSize, completedPage * completedPageSize);
        pageServices.forEach((service) => {
            const row = document.createElement('tr');
            row.dataset.company = service.firma || '';
            addCompany(service.firma);
            addSelectionCheckbox(row, service);
            [formatServiceDate(service.Data), service.nazwa_sluzby, hasVehicleCount(service) ? service.liczba_pojazdow : '', service.uwagi_grafikowe || '-', formatTime(service.godzina_rozpoczecia), service.miejsce_rozpoczecia || '-', formatTime(service.godzina_zakoczenia), calculateServiceDuration(service), service.miejsce_zakonczenia || '-', service.firma || '-'].forEach((value, index) => {
                const cell = document.createElement('td');
                cell.dataset.label = serviceColumnLabels[index];
                if (index === 2 && !hasVehicleCount(service)) cell.classList.add('mobile-hide');
                if (index === 0) {
                    renderServiceDate(cell, value);
                } else {
                    cell.textContent = value;
                }
                if (index === 4) addPreviousTime(cell, value, service.poprzednia_godzina_rozpoczecia, true);
                if (index === 6) addPreviousTime(cell, value, service.poprzednia_godzina_zakonczenia);
                row.appendChild(cell);
            });
            const actionCell = document.createElement('td');
            actionCell.dataset.label = 'Akcje';
            addCopyButton(actionCell, service);
            const detailsLink = document.createElement('a');
            detailsLink.className = 'btn btn-sm btn-outline-info me-2';
            detailsLink.href = '#';
            detailsLink.textContent = 'Szczegóły';
            detailsLink.addEventListener('click', (event) => {
                event.preventDefault();
                showServiceDetails(service.id);
            });
            actionCell.appendChild(detailsLink);
            const editLink = document.createElement('a');
            actionCell.className = 'text-nowrap';
            editLink.className = 'btn btn-sm btn-outline-light me-2';
            editLink.href = `edytuj-sluzbe.html?id=${encodeURIComponent(service.id)}`;
            editLink.textContent = 'Edytuj';
            actionCell.appendChild(editLink);
            addDeleteButton(actionCell, service, row);
            row.appendChild(actionCell);
            completedServicesBody.appendChild(row);
        });
    }
    completedPageInfo.textContent = `Strona ${completedPage} z ${totalPages}`;
    previousCompletedPage.disabled = completedPage <= 1;
    nextCompletedPage.disabled = completedPage >= totalPages;
    selectAllCompleted.checked = false;
    selectAllCompleted.indeterminate = false;
    updateSelectAllState(completedServicesBody, selectAllCompleted);
};

if (previousCompletedPage) {
    previousCompletedPage.addEventListener('click', () => {
        if (completedPage > 1) {
            completedPage--;
            renderCompletedPage();
        }
    });
}
if (nextCompletedPage) {
    nextCompletedPage.addEventListener('click', () => {
        const filteredCount = getFilteredCompletedServices().length;
        if (completedPage < Math.ceil(filteredCount / completedPageSize)) {
            completedPage++;
            renderCompletedPage();
        }
    });
}

if (completedServicesMonth) {
    completedServicesMonth.addEventListener('change', () => {
        localStorage.setItem('graficon-completed-month', completedServicesMonth.value);
        applyTableFilters();
    });
}
if (completedServicesAll) {
    completedServicesAll.addEventListener('change', () => {
        if (completedServicesMonth) completedServicesMonth.disabled = completedServicesAll.checked;
        localStorage.setItem('graficon-completed-all', completedServicesAll.checked ? '1' : '0');
        applyTableFilters();
    });
}

const loadCompletedServices = () => {
    if (!completedServicesBody) return Promise.resolve();
    completedLoaded = false;
    completedServices = [];
    dataState.showTableLoading(completedServicesBody, 11, 'Ładowanie zakończonych służb...');
    return fetch(`../api/przeszle-sluzby.php?timestamp=${Date.now()}`)
    .then((response) => {
        if (response.status === 401) {
            window.location.href = 'logowanie.html';
            return Promise.reject(new Error('Wymagane logowanie.'));
        }
        if (!response.ok) {
            throw new Error('Nie udało się pobrać zakończonych służb.');
        }
        return response.json();
    })
    .then((services) => {
        allServices = allServices.concat(services);
        completedServices = services;
        completedLoaded = true;
        services.forEach((service) => addCompany(service.firma));
        restoreCompanyFilter();
        renderCalendar();
        applyTableFilters();
    })
    .catch(() => {
        dataState.showTableError(
            completedServicesBody,
            11,
            'Nie udało się pobrać zakończonych służb.',
            loadCompletedServices
        );
    });
};
