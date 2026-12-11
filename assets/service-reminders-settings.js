(() => {
    const settingsKey = 'graficon-service-reminders';
    const enabledInput = document.getElementById('service-reminders-enabled');
    const leadInput = document.getElementById('service-reminders-lead');
    const status = document.getElementById('service-reminders-status');
    const enablePushButton = document.getElementById('service-reminders-push-enable');
    const disablePushButton = document.getElementById('service-reminders-push-disable');
    const leadOptions = [15, 30, 60, 120];
    let pushPublicKey = null;
    let serviceWorkerRegistration = null;
    let activeSubscription = null;

    const setStatus = (message, isError = false) => {
        status.textContent = message;
        status.classList.toggle('text-danger', isError);
        status.classList.toggle('text-body-secondary', !isError);
    };

    const readSettings = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
            return {
                enabled: saved.enabled !== false,
                leadMinutes: leadOptions.includes(Number(saved.leadMinutes))
                    ? Number(saved.leadMinutes)
                    : 60,
            };
        } catch (error) {
            console.error('Nie udało się odczytać ustawień przypomnień.', error);
            setStatus('Nie udało się odczytać zapisanych ustawień przypomnień.', true);
            return { enabled: true, leadMinutes: 60 };
        }
    };

    const saveLocalSettings = () => {
        const settings = {
            enabled: enabledInput.checked,
            leadMinutes: Number(leadInput.value),
        };
        if (!leadOptions.includes(settings.leadMinutes)) {
            setStatus('Wybierz prawidłowe wyprzedzenie przypomnienia.', true);
            return;
        }

        try {
            localStorage.setItem(settingsKey, JSON.stringify(settings));
            setStatus('Ustawienia przypomnień zapisane.');
        } catch (error) {
            console.error('Nie udało się zapisać ustawień przypomnień.', error);
            setStatus('Nie udało się zapisać ustawień. Sprawdź ustawienia przeglądarki.', true);
            return;
        }

        if (activeSubscription) {
            saveSubscription(activeSubscription).then(() => {
                setStatus('Ustawienia zapisane. Wyprzedzenie powiadomień Push zostało zaktualizowane.');
            }).catch((error) => {
                console.error('Nie udało się zaktualizować ustawień powiadomień Push.', error);
                setStatus('Ustawienia lokalne zapisano, ale nie udało się zmienić wyprzedzenia Push.', true);
            });
        }
    };

    const readResponse = async (response) => {
        let data;
        try {
            data = await response.json();
        } catch (error) {
            throw new Error('Serwer zwrócił nieprawidłową odpowiedź.');
        }
        if (response.status === 401) {
            window.location.href = 'logowanie.html';
            throw new Error('Wymagane logowanie.');
        }
        if (!response.ok) {
            throw new Error(typeof data.message === 'string' ? data.message : 'Operacja nie powiodła się.');
        }
        return data;
    };

    const getPushConfiguration = async () => {
        const response = await fetch(`../api/service-reminders.php?timestamp=${Date.now()}`, {
            cache: 'no-store',
        });
        return readResponse(response);
    };

    const sendSubscriptionRequest = async (method, fields) => {
        const body = new URLSearchParams({
            ...fields,
            csrf_token: await window.graficonGetCsrfToken(),
        });
        const response = await fetch('../api/service-reminders.php', {
            method,
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body,
        });
        return readResponse(response);
    };

    const saveSubscription = async (subscription) => {
        await sendSubscriptionRequest('POST', {
            subscription: JSON.stringify(subscription.toJSON()),
            lead_minutes: String(leadInput.value),
        });
    };

    const encodeApplicationServerKey = (key) => {
        const padding = '='.repeat((4 - (key.length % 4)) % 4);
        const base64 = (key + padding).replace(/-/g, '+').replace(/_/g, '/');
        const raw = atob(base64);
        return Uint8Array.from(raw, (character) => character.charCodeAt(0));
    };

    const showSubscriptionState = (enabled) => {
        enablePushButton.hidden = enabled;
        disablePushButton.hidden = !enabled;
    };

    const enablePush = async () => {
        enablePushButton.disabled = true;
        try {
            const permission = Notification.permission === 'granted'
                ? 'granted'
                : await Notification.requestPermission();
            if (permission !== 'granted') {
                setStatus('Zezwól na powiadomienia w przeglądarce, aby włączyć Web Push.', true);
                return;
            }

            const subscription = serviceWorkerRegistration.pushManager.getSubscription();
            activeSubscription = await subscription || await serviceWorkerRegistration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: encodeApplicationServerKey(pushPublicKey),
            });
            await saveSubscription(activeSubscription);
            showSubscriptionState(true);
            setStatus('Powiadomienia Push są włączone na tym urządzeniu.');
        } catch (error) {
            console.error('Nie udało się włączyć powiadomień Push.', error);
            setStatus(error.message || 'Nie udało się włączyć powiadomień Push.', true);
        } finally {
            enablePushButton.disabled = false;
        }
    };

    const disablePush = async () => {
        disablePushButton.disabled = true;
        try {
            const subscription = activeSubscription
                || await serviceWorkerRegistration.pushManager.getSubscription();
            if (!subscription) {
                activeSubscription = null;
                showSubscriptionState(false);
                setStatus('Powiadomienia Push są już wyłączone na tym urządzeniu.');
                return;
            }

            await sendSubscriptionRequest('DELETE', { endpoint: subscription.endpoint });
            const unsubscribed = await subscription.unsubscribe();
            if (!unsubscribed) {
                throw new Error('Nie udało się usunąć subskrypcji z przeglądarki.');
            }
            activeSubscription = null;
            showSubscriptionState(false);
            setStatus('Powiadomienia Push zostały wyłączone na tym urządzeniu.');
        } catch (error) {
            console.error('Nie udało się wyłączyć powiadomień Push.', error);
            setStatus(error.message || 'Nie udało się wyłączyć powiadomień Push.', true);
        } finally {
            disablePushButton.disabled = false;
        }
    };

    const settings = readSettings();
    enabledInput.checked = settings.enabled;
    leadInput.value = String(settings.leadMinutes);
    enabledInput.addEventListener('change', saveLocalSettings);
    leadInput.addEventListener('change', saveLocalSettings);
    enablePushButton.addEventListener('click', enablePush);
    disablePushButton.addEventListener('click', disablePush);
    showSubscriptionState(false);
    enablePushButton.disabled = true;

    if (!('serviceWorker' in navigator)
        || !('PushManager' in window)
        || !('Notification' in window)
        || !window.graficonGetCsrfToken) {
        enablePushButton.disabled = true;
        disablePushButton.disabled = true;
        setStatus('Ta przeglądarka nie obsługuje Web Push. Przypomnienia w otwartej aplikacji nadal są dostępne.');
        return;
    }

    getPushConfiguration()
        .then(async (configuration) => {
            serviceWorkerRegistration = await navigator.serviceWorker.register('../service-worker.js', {
                scope: '../',
            });
            activeSubscription = await serviceWorkerRegistration.pushManager.getSubscription();
            if (activeSubscription) showSubscriptionState(true);

            if (!configuration.pushAvailable || typeof configuration.publicKey !== 'string') {
                enablePushButton.disabled = true;
                if (activeSubscription) {
                    setStatus('Klucze VAPID nie są skonfigurowane. Istniejącą subskrypcję możesz wyłączyć na tym urządzeniu.');
                    return;
                }
                setStatus('Web Push wymaga konfiguracji kluczy VAPID na serwerze. Przypomnienia w otwartej aplikacji działają niezależnie.');
                return;
            }

            pushPublicKey = configuration.publicKey;
            if (activeSubscription) {
                await saveSubscription(activeSubscription);
                setStatus('Powiadomienia Push są włączone na tym urządzeniu.');
            } else {
                enablePushButton.disabled = false;
            }
        })
        .catch((error) => {
            console.error('Nie udało się przygotować powiadomień Push.', error);
            enablePushButton.disabled = true;
            setStatus(error.message || 'Nie udało się przygotować powiadomień Push.', true);
        });
})();
