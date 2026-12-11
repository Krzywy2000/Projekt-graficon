(() => {
    const formatConflictDate = (date) => {
        const parsedDate = new Date(`${date}T00:00:00`);
        return Number.isNaN(parsedDate.getTime())
            ? date
            : parsedDate.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    };

    document.querySelectorAll('form[data-service-overlap-check]').forEach((form) => {
        const status = form.querySelector('[data-service-overlap-status]');
        const dateField = form.elements.namedItem('date');
        const startField = form.elements.namedItem('start_time');
        const endField = form.elements.namedItem('end_time');
        const vehicleCountField = form.elements.namedItem('vehicle_count');
        const serviceIdField = form.elements.namedItem('id');
        let activeController = null;
        let debounceTimer = null;
        let lastRequestKey = '';
        let lastConflicts = null;
        let allowNextSubmit = false;

        const setStatus = (type, message, conflicts = []) => {
            status.replaceChildren();
            status.className = `alert alert-${type} py-2 mt-3`;
            status.textContent = message;

            if (conflicts.length > 0) {
                const list = document.createElement('ul');
                list.className = 'mb-0 mt-2';
                conflicts.forEach((conflict) => {
                    const item = document.createElement('li');
                    const summary = document.createElement('span');
                    summary.textContent = `${conflict.service_name} — ${formatConflictDate(conflict.date)}, ${conflict.start_time}–${conflict.end_time}`;
                    item.appendChild(summary);

                    const conflictId = Number(conflict.id);
                    if (Number.isSafeInteger(conflictId) && conflictId > 0) {
                        const editLink = document.createElement('a');
                        editLink.className = 'd-block mt-1';
                        editLink.href = `edytuj-sluzbe.html?id=${conflictId}`;
                        editLink.target = '_blank';
                        editLink.rel = 'noopener noreferrer';
                        editLink.textContent = 'Edytuj kolidującą służbę w nowej karcie →';
                        item.appendChild(editLink);
                    }
                    list.appendChild(item);
                });
                status.appendChild(list);
            }
        };

        const getRequest = () => {
            const date = dateField?.value || '';
            const startTime = startField?.value || '';
            const endTime = endField?.value || (vehicleCountField ? startTime : '');
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !startTime || !endTime) {
                return null;
            }

            const params = new URLSearchParams({ date, start_time: startTime, end_time: endTime });
            if (vehicleCountField?.value) params.set('vehicle_count', vehicleCountField.value);
            if (serviceIdField?.value) params.set('exclude_id', serviceIdField.value);
            return { key: params.toString(), params };
        };

        const check = async () => {
            window.clearTimeout(debounceTimer);
            const request = getRequest();
            if (!request) {
                activeController?.abort();
                activeController = null;
                lastRequestKey = '';
                lastConflicts = null;
                status.classList.add('d-none');
                return [];
            }
            if (request.key === lastRequestKey && lastConflicts !== null) {
                return lastConflicts;
            }

            activeController?.abort();
            const controller = new AbortController();
            activeController = controller;
            lastRequestKey = request.key;
            lastConflicts = null;
            setStatus('info', 'Sprawdzam kolizje z istniejącymi służbami…');

            try {
                const response = await fetch(`../api/service-overlaps.php?${request.params}`, {
                    signal: controller.signal,
                    headers: { Accept: 'application/json' },
                });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.message || 'Nie udało się sprawdzić kolizji służb.');
                }
                if (activeController !== controller) return null;

                lastConflicts = data.conflicts;
                if (lastConflicts.length > 0) {
                    const message = form.dataset.overlapPolicy === 'block'
                        ? 'Ta zmiana spowoduje kolizję. Zmień datę lub godziny — zapisywanie z konfliktem jest niedozwolone.'
                        : 'Służba nachodzi na istniejącą. Przed zapisem możesz wrócić do edycji albo świadomie kontynuować.';
                    setStatus('warning', message, lastConflicts);
                } else {
                    status.classList.add('d-none');
                }
                return lastConflicts;
            } catch (error) {
                if (error.name === 'AbortError' || activeController !== controller) return null;
                lastConflicts = null;
                setStatus('warning', 'Nie udało się automatycznie sprawdzić kolizji. Zapis zostanie zweryfikowany przez serwer.');
                return null;
            }
        };

        const queueCheck = () => {
            window.clearTimeout(debounceTimer);
            activeController?.abort();
            debounceTimer = window.setTimeout(check, 300);
        };

        [dateField, startField, endField, vehicleCountField].filter(Boolean).forEach((field) => {
            field.addEventListener('input', queueCheck);
            field.addEventListener('change', queueCheck);
        });

        form.addEventListener('submit', async (event) => {
            if (allowNextSubmit) {
                allowNextSubmit = false;
                return;
            }

            event.preventDefault();
            const submitter = event.submitter;
            const submitButton = submitter || form.querySelector('button[type="submit"], input[type="submit"]');
            const conflicts = await check();

            if (conflicts?.length > 0 && form.dataset.overlapPolicy === 'block') {
                window.graficonResetButton?.(submitButton);
                status.focus();
                return;
            }

            if (conflicts?.length > 0) {
                const conflictNames = conflicts
                    .map((conflict) => `${conflict.service_name} (${formatConflictDate(conflict.date)}, ${conflict.start_time}–${conflict.end_time})`)
                    .join('; ');
                let confirmed = false;
                try {
                    confirmed = await window.graficonConfirm({
                        title: 'Wykryto kolizję służb',
                        message: `Konfliktujące służby: ${conflictNames}. Czy mimo to zapisać tę służbę?`,
                        confirmText: 'Zapisz mimo konfliktu',
                        confirmClass: 'btn-warning',
                    });
                } catch (error) {
                    setStatus('danger', 'Nie udało się otworzyć potwierdzenia zapisu. Sprawdź konflikt i spróbuj ponownie.');
                }
                if (!confirmed) {
                    window.graficonResetButton?.(submitButton);
                    return;
                }
            }

            window.graficonResetButton?.(submitButton);
            allowNextSubmit = true;
            if (submitter && submitter.form === form) {
                form.requestSubmit(submitter);
            } else {
                form.requestSubmit();
            }
        });

        window.graficonServiceOverlaps = window.graficonServiceOverlaps || {};
        window.graficonServiceOverlaps[form.id] = check;
    });
})();
