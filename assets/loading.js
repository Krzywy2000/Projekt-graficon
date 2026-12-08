(() => {
    let theme = 'dark';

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
            themeColor.content = activeTheme === 'light' ? '#F6F8F9' : '#111719';
        }
    };

    window.graficonApplyThemePreference(theme);
    document.addEventListener('DOMContentLoaded', () => {
        window.graficonApplyThemePreference(document.documentElement.dataset.bsTheme);
    }, { once: true });
})();

window.addEventListener('load', () => {
    document.documentElement.classList.add('page-ready');
});
