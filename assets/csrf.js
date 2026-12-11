window.graficonGetCsrfToken = async () => {
    const response = await fetch('../api/csrf-token.php', { cache: 'no-store' });
    if (response.status === 401) {
        window.location.href = 'logowanie.html';
        throw new Error('Wymagane logowanie.');
    }
    if (!response.ok) throw new Error('Nie udało się pobrać tokenu bezpieczeństwa.');
    const data = await response.json();
    if (typeof data.token !== 'string' || !data.token) {
        throw new Error('Nieprawidłowy token bezpieczeństwa.');
    }
    return data.token;
};
