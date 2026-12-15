(() => {
    if (window.graficonServiceRemindersInitialized) return;
    window.graficonServiceRemindersInitialized = true;

    const settingsKey = 'graficon-service-reminders';
    const sentKey = 'graficon-service-reminders-sent';
    const leadOptions = [15, 30, 60, 120];
    const sentInThisPage = new Set();
    const appRoot = new URL('../', document.currentScript.src);

    const readSettings = () => {
        try {
            const settings = JSON.parse(localStorage.getItem(settingsKey) || '{}');
            return {
                enabled: settings.enabled !== false,
                leadMinutes: leadOptions.includes(Number(settings.leadMinutes))
                    ? Number(settings.leadMinutes)
                    : 60,
            };
        } catch (error) {
            console.error('Nie udało się odczytać ustawień przypomnień.', error);
            return { enabled: true, leadMinutes: 60 };
        }
    };
    window.graficonGetServiceReminderSettings = readSettings;

    const showReminder = (service, date, time) => {
        let container = document.getElementById('service-reminder-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'service-reminder-toast-container';
            container.className = 'service-reminder-toast-container';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'false');
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = 'service-reminder-toast';
        toast.setAttribute('role', 'status');
        const icon = document.createElement('span');
        icon.className = 'service-reminder-toast-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = '<i class="fa-solid fa-bell"></i>';
        const content = document.createElement('div');
        content.className = 'service-reminder-toast-content';
        const title = document.createElement('strong');
        title.className = 'service-reminder-toast-title';
        title.textContent = 'Zbliża się Twoja służba';
        const details = document.createElement('p');
        details.className = 'service-reminder-toast-details';
        details.textContent = `${service.nazwa_sluzby || 'Zaplanowana służba'} · ${time}`;
        const link = document.createElement('a');
        link.className = 'service-reminder-toast-link';
        link.href = new URL(`pages/grafik.html?date=${encodeURIComponent(date)}`, appRoot).href;
        const linkText = document.createElement('span');
        linkText.textContent = 'Otwórz grafik';
        const linkIcon = document.createElement('i');
        linkIcon.className = 'fa-solid fa-arrow-right';
        linkIcon.setAttribute('aria-hidden', 'true');
        link.append(linkText, linkIcon);
        content.append(title, details, link);
        toast.append(icon, content);
        container.appendChild(toast);
        window.setTimeout(() => toast.remove(), 15000);
    };

    const readSentReminders = () => {
        try {
            const sent = JSON.parse(localStorage.getItem(sentKey) || '{}');
            return sent && typeof sent === 'object' && !Array.isArray(sent) ? sent : {};
        } catch (error) {
            console.error('Nie udało się odczytać historii przypomnień.', error);
            return {};
        }
    };

    window.graficonCheckServiceReminders = (services) => {
        const settings = readSettings();
        if (!settings.enabled || document.hidden || !Array.isArray(services)) return;

        const now = Date.now();
        const sent = readSentReminders();
        let changed = false;
        Object.keys(sent).forEach((key) => {
            if (!Number.isFinite(Number(sent[key])) || Number(sent[key]) < now - 7 * 86400000) {
                delete sent[key];
                changed = true;
            }
        });

        services.forEach((service) => {
            const date = String(service.Data || '').slice(0, 10);
            const time = String(service.godzina_rozpoczecia || '').slice(0, 8);
            if (!service.id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return;

            const normalizedTime = time.length === 5 ? `${time}:00` : time;
            const start = new Date(`${date}T${normalizedTime}`).getTime();
            if (!Number.isFinite(start)) return;

            const minutesUntilStart = (start - now) / 60000;
            if (minutesUntilStart <= settings.leadMinutes - 1 || minutesUntilStart > settings.leadMinutes) return;

            const key = `${service.id}:${date}:${normalizedTime}`;
            if (sentInThisPage.has(key) || sent[key]) return;

            sentInThisPage.add(key);
            sent[key] = now;
            changed = true;
            showReminder(service, date, normalizedTime.slice(0, 5));
        });

        if (changed) {
            try {
                localStorage.setItem(sentKey, JSON.stringify(sent));
            } catch (error) {
                console.error('Nie udało się zapisać historii przypomnień.', error);
            }
        }
    };

    if (!document.getElementById('upcoming-services-body')) {
        const loadServiceReminders = () => {
            if (document.hidden || !readSettings().enabled) return;
            const endpoint = new URL('api/services.php', appRoot);
            endpoint.searchParams.set('timestamp', String(Date.now()));
            fetch(endpoint, { cache: 'no-store' })
                .then((response) => {
                    if (response.status === 401) return null;
                    if (!response.ok) throw new Error('Nie udało się pobrać służb do przypomnienia.');
                    return response.json();
                })
                .then((services) => {
                    if (Array.isArray(services)) window.graficonCheckServiceReminders(services);
                })
                .catch((error) => console.error('Nie udało się sprawdzić przypomnień o służbach.', error));
        };

        loadServiceReminders();
        window.setInterval(loadServiceReminders, 30000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) loadServiceReminders();
        });
    }
})();
