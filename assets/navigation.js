(() => {
    const navigationBars = document.querySelectorAll('.navbar');
    if (navigationBars.length === 0) {
        return;
    }

    const updateNavigation = () => {
        const isScrolled = window.scrollY > 40;
        navigationBars.forEach((navigationBar) => {
            navigationBar.classList.toggle('navbar-compact', isScrolled);
        });
    };

    window.addEventListener('scroll', updateNavigation, { passive: true });
    updateNavigation();
})();
