(() => {
    let theme = 'dark';
    let loadingMessage = 'Przygotowujemy Twój grafik';

    try {
        const savedPreferences = JSON.parse(localStorage.getItem('graficon-preferences') || '{}');
        if (savedPreferences && typeof savedPreferences === 'object' && !Array.isArray(savedPreferences)) {
            theme = savedPreferences.theme === 'light' ? 'light' : 'dark';
        }
    } catch (error) {
        console.error('Nie udało się odczytać preferencji motywu.', error);
    }

    window.graficonApplyThemePreference = (preference) => {
        const activeTheme = preference === 'light' ? 'light' : 'dark';
        document.documentElement.dataset.bsTheme = activeTheme;
        const themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) {
            themeColor.content = activeTheme === 'light' ? '#FAFCF9' : '#111719';
        }
    };

    window.graficonApplyThemePreference(theme);

    window.graficonSetLoadingMessage = (message) => {
        if (typeof message !== 'string' || message.trim() === '') {
            throw new TypeError('Komunikat ekranu ładowania musi być niepustym tekstem.');
        }

        loadingMessage = message;
        const status = document.querySelector('.page-loading-message');
        if (status) {
            status.textContent = message;
        }
    };

    const createLoadingScreen = () => {
        if (!document.body || document.querySelector('.page-loading-screen')) {
            return;
        }

        const screen = document.createElement('div');
        screen.className = 'page-loading-screen';

        const panel = document.createElement('div');
        panel.className = 'page-loading-panel';

        const logo = document.createElement('div');
        logo.className = 'page-loading-logo';
        logo.setAttribute('aria-hidden', 'true');

        const brand = document.createElement('p');
        brand.className = 'page-loading-brand';
        brand.textContent = 'GRAFICON';
        brand.setAttribute('aria-hidden', 'true');

        const status = document.createElement('p');
        status.className = 'page-loading-message';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.setAttribute('aria-atomic', 'true');
        status.textContent = loadingMessage;

        const detail = document.createElement('p');
        detail.className = 'page-loading-detail';
        detail.textContent = 'Za chwilę wszystko będzie gotowe.';
        detail.setAttribute('aria-hidden', 'true');

        const progress = document.createElement('div');
        progress.className = 'page-loading-progress';
        progress.setAttribute('aria-hidden', 'true');
        progress.appendChild(document.createElement('span'));

        panel.append(logo, brand, status, detail, progress);
        screen.appendChild(panel);
        document.body.appendChild(screen);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createLoadingScreen, { once: true });
    } else {
        createLoadingScreen();
    }

    document.addEventListener('DOMContentLoaded', () => {
        window.graficonApplyThemePreference(document.documentElement.dataset.bsTheme);
    }, { once: true });
})();

const markPageReady = () => {
    document.documentElement.classList.add('page-ready');
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markPageReady, { once: true });
} else {
    markPageReady();
}

window.addEventListener('load', markPageReady, { once: true });
