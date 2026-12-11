self.addEventListener('push', (event) => {
    if (!event.data) {
        console.error('Pominięto powiadomienie Push bez danych.');
        return;
    }

    let payload;
    try {
        payload = event.data.json();
    } catch (error) {
        console.error('Pominięto nieprawidłowe dane powiadomienia Push.', error);
        return;
    }

    if (!payload || typeof payload.title !== 'string' || typeof payload.body !== 'string') {
        console.error('Pominięto niekompletne dane powiadomienia Push.');
        return;
    }

    const serviceStart = Date.parse(payload.serviceStart);
    if (!Number.isFinite(serviceStart) || Date.now() >= serviceStart) return;

    event.waitUntil(self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: new URL('assets/favicon/favicon-192.png', self.registration.scope).href,
        badge: new URL('assets/favicon/favicon-192.png', self.registration.scope).href,
        tag: typeof payload.tag === 'string' ? payload.tag : 'graficon-service-reminder',
        data: { url: typeof payload.url === 'string' ? payload.url : 'index.html' },
    }));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = new URL(event.notification.data?.url || 'index.html', self.registration.scope);
    if (target.origin !== self.location.origin || !target.href.startsWith(self.registration.scope)) {
        target.href = new URL('index.html', self.registration.scope).href;
    }

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of windows) {
            if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
                await client.focus();
                if ('navigate' in client) await client.navigate(target.href);
                return;
            }
        }
        await self.clients.openWindow(target.href);
    })());
});
