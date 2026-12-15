(() => {
    if (document.body.classList.contains('app-shell')) {
        const remindersScript = document.createElement('script');
        remindersScript.src = new URL('service-reminders.js', document.currentScript.src).href;
        document.head.appendChild(remindersScript);
    }

    if (!document.querySelector('link[data-graficon-font-awesome]')) {
        const fontAwesome = document.createElement('link');
        fontAwesome.rel = 'stylesheet';
        fontAwesome.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css';
        fontAwesome.crossOrigin = 'anonymous';
        fontAwesome.referrerPolicy = 'no-referrer';
        fontAwesome.dataset.graficonFontAwesome = 'true';
        document.head.appendChild(fontAwesome);
    }

    let interfacePreferences = {};
    try {
        const savedPreferences = JSON.parse(localStorage.getItem('graficon-preferences') || '{}');
        interfacePreferences = savedPreferences && typeof savedPreferences === 'object' && !Array.isArray(savedPreferences)
            ? savedPreferences
            : {};
        if (interfacePreferences.density === 'compact') {
            document.documentElement.dataset.interfaceDensity = 'compact';
        }
    } catch (error) {
        console.error('Nie udało się odczytać preferencji interfejsu.', error);
    }

    const navigationBars = document.querySelectorAll('.navbar');
    const desktopNavigation = window.matchMedia('(min-width: 992px)');
    if (document.body.classList.contains('app-shell')) {
        if (!document.getElementById('mobile-bottom-nav')) {
            const bottomNav = document.createElement('nav');
            bottomNav.id = 'mobile-bottom-nav';
            bottomNav.className = 'mobile-bottom-nav';
            bottomNav.setAttribute('aria-label', 'Mobilna nawigacja');
            const path = window.location.pathname;
            const currentPath = path.endsWith('/') ? `${path}index.html` : path;
            const normalizePath = (href) => new URL(href, appRoot).pathname.replace(/\/+$/, '') || '/';
            const brandLink = document.querySelector('body.app-shell > .navbar .navbar-brand');
            const appRoot = brandLink ? new URL('.', brandLink.href) : new URL('./', document.baseURI);
            const normalizedCurrentPath = normalizePath(currentPath);
            const bottomItems = [
                { label: 'Główna', icon: 'fa-house', href: new URL('index.html', appRoot).pathname },
                { label: 'Grafik', icon: 'fa-calendar-days', href: new URL('pages/grafik.html', appRoot).pathname },
                { label: 'Dodaj', icon: 'fa-calendar-plus', href: new URL('pages/dodaj-sluzbe.html', appRoot).pathname },
                { label: 'Statystyki', icon: 'fa-chart-simple', href: new URL('pages/statystyki.html', appRoot).pathname },
                { label: 'Więcej', icon: 'fa-bars', href: '#' },
            ];
            let moreButton;
            bottomItems.forEach((item) => {
                const link = document.createElement(item.label === 'Więcej' ? 'button' : 'a');
                if (item.label === 'Więcej') {
                    link.type = 'button';
                    link.setAttribute('aria-expanded', 'false');
                    link.setAttribute('aria-controls', 'mobile-more-sheet');
                    link.setAttribute('aria-haspopup', 'dialog');
                    moreButton = link;
                    link.addEventListener('click', () => {
                        const sheet = document.getElementById('mobile-more-sheet');
                        const isOpen = sheet?.classList.contains('mobile-more-sheet-open');
                        setMobileMoreSheetOpen(!isOpen);
                    });
                } else {
                    link.href = item.href;
                }
                link.className = 'mobile-bottom-nav-item';
                if (item.label === 'Dodaj') {
                    link.classList.add('mobile-bottom-nav-item-primary');
                }
                if (item.label !== 'Więcej' && normalizedCurrentPath === normalizePath(item.href)) {
                    link.classList.add('active');
                    link.setAttribute('aria-current', 'page');
                }
                link.innerHTML = `<i class="fa-solid ${item.icon}" aria-hidden="true"></i><span>${item.label}</span>`;
                bottomNav.appendChild(link);
            });
            const meta = document.createElement('div');
            meta.className = 'mobile-bottom-nav-meta';
            meta.textContent = '© 2026 Graficon · Wersja 1.6';
            bottomNav.appendChild(meta);

            const backdrop = document.createElement('button');
            backdrop.type = 'button';
            backdrop.id = 'mobile-more-backdrop';
            backdrop.className = 'mobile-more-backdrop';
            backdrop.setAttribute('aria-label', 'Zamknij menu');
            backdrop.addEventListener('click', () => setMobileMoreSheetOpen(false));

            const sheet = document.createElement('section');
            sheet.id = 'mobile-more-sheet';
            sheet.className = 'mobile-more-sheet';
            sheet.setAttribute('aria-modal', 'true');
            sheet.setAttribute('role', 'dialog');

            const handle = document.createElement('div');
            handle.className = 'mobile-more-sheet-handle';
            const sheetHeader = document.createElement('div');
            sheetHeader.className = 'mobile-more-sheet-header';
            const sheetTitle = document.createElement('strong');
            sheetTitle.id = 'mobile-more-sheet-title';
            sheetTitle.textContent = 'Więcej';
            sheet.setAttribute('aria-labelledby', sheetTitle.id);
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'mobile-more-sheet-close';
            close.setAttribute('aria-label', 'Zamknij menu');
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            close.addEventListener('click', () => setMobileMoreSheetOpen(false));
            sheetHeader.append(sheetTitle, close);
            sheet.append(handle, sheetHeader);

            const sheetSections = [
                {
                    title: 'Narzędzia',
                    items: [
                        ['Baza pojazdów', new URL('pages/baza-pojazdow.html', appRoot).pathname, 'fa-bus'],
                        ['Projekt grafiku', new URL('pages/projekt-grafiku.html', appRoot).pathname, 'fa-calendar-check'],
                    ],
                },
                {
                    title: 'Informacje',
                    items: [
                        ['Komunikaty', new URL('pages/komunikaty.html', appRoot).pathname, 'fa-bullhorn'],
                        ['Historia służb', new URL('pages/historia-sluzb.html', appRoot).pathname, 'fa-clock-rotate-left'],
                    ],
                },
                {
                    title: 'Konto',
                    items: [
                        ['Ustawienia', new URL('pages/ustawienia.html', appRoot).pathname, 'fa-gear'],
                        ['O aplikacji', new URL('pages/o-graficonie.html', appRoot).pathname, 'fa-circle-info'],
                        ['Wyloguj', new URL('api/logout.php', appRoot).pathname, 'fa-right-from-bracket'],
                    ],
                },
            ];
            let hasActiveMoreLink = false;
            sheetSections.forEach((section) => {
                const sectionElement = document.createElement('div');
                sectionElement.className = 'mobile-more-section';
                const title = document.createElement('div');
                title.className = 'mobile-more-section-title';
                title.textContent = section.title;
                sectionElement.appendChild(title);
                section.items.forEach(([label, href, icon]) => {
                    const link = document.createElement('a');
                    link.className = 'mobile-more-link';
                    link.href = href;
                    if (normalizedCurrentPath === normalizePath(href)) {
                        link.classList.add('active');
                        link.setAttribute('aria-current', 'page');
                        hasActiveMoreLink = true;
                    }
                    link.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i><span>${label}</span><i class="fa-solid fa-chevron-right mobile-more-arrow" aria-hidden="true"></i>`;
                    sectionElement.appendChild(link);
                });
                sheet.appendChild(sectionElement);
            });
            if (hasActiveMoreLink) {
                moreButton.classList.add('active');
                moreButton.setAttribute('aria-current', 'true');
            }

            document.body.appendChild(bottomNav);
            document.body.append(backdrop, sheet);

            const getFocusableSheetElements = () => Array.from(sheet.querySelectorAll(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )).filter((element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden');

            let activeSheetPointerId = null;
            let sheetDragStartY = 0;
            let sheetDragDistance = 0;
            const resetSheetDrag = () => {
                activeSheetPointerId = null;
                sheetDragStartY = 0;
                sheetDragDistance = 0;
                sheet.classList.remove('mobile-more-sheet-dragging');
                sheet.style.removeProperty('transform');
            };
            const setMobileMoreSheetOpen = (isOpen) => {
                if (!isOpen) resetSheetDrag();
                sheet.classList.toggle('mobile-more-sheet-open', isOpen);
                backdrop.classList.toggle('mobile-more-backdrop-open', isOpen);
                moreButton.setAttribute('aria-expanded', String(isOpen));
                if (isOpen) {
                    requestAnimationFrame(() => {
                        if (sheet.classList.contains('mobile-more-sheet-open')) {
                            getFocusableSheetElements()[0]?.focus();
                        }
                    });
                } else {
                    moreButton.focus();
                }
            };

            handle.addEventListener('pointerdown', (event) => {
                if (
                    !sheet.classList.contains('mobile-more-sheet-open')
                    || !event.isPrimary
                    || (event.pointerType === 'mouse' && event.button !== 0)
                ) {
                    return;
                }

                activeSheetPointerId = event.pointerId;
                sheetDragStartY = event.clientY;
                sheetDragDistance = 0;
                sheet.classList.add('mobile-more-sheet-dragging');
                handle.setPointerCapture(event.pointerId);
                event.preventDefault();
            });
            handle.addEventListener('pointermove', (event) => {
                if (event.pointerId !== activeSheetPointerId) return;

                sheetDragDistance = Math.max(0, event.clientY - sheetDragStartY);
                sheet.style.transform = `translateY(${sheetDragDistance}px)`;
            });
            handle.addEventListener('pointerup', (event) => {
                if (event.pointerId !== activeSheetPointerId) return;
                if (sheetDragDistance >= 64) {
                    setMobileMoreSheetOpen(false);
                } else {
                    resetSheetDrag();
                }
            });
            handle.addEventListener('pointercancel', resetSheetDrag);
            window.addEventListener('scroll', () => {
                if (sheet.classList.contains('mobile-more-sheet-open')) {
                    setMobileMoreSheetOpen(false);
                }
            }, { passive: true });

            document.addEventListener('keydown', (event) => {
                if (!sheet.classList.contains('mobile-more-sheet-open')) {
                    return;
                }
                if (event.key === 'Escape') {
                    event.preventDefault();
                    setMobileMoreSheetOpen(false);
                    return;
                }
                if (event.key !== 'Tab') {
                    return;
                }

                const focusableElements = getFocusableSheetElements();
                const firstElement = focusableElements[0];
                const lastElement = focusableElements[focusableElements.length - 1];
                if (!firstElement || !lastElement) {
                    return;
                }
                const focusIsOutsideSheet = !sheet.contains(document.activeElement);
                if (event.shiftKey && (document.activeElement === firstElement || focusIsOutsideSheet)) {
                    event.preventDefault();
                    lastElement.focus();
                } else if (!event.shiftKey && (document.activeElement === lastElement || focusIsOutsideSheet)) {
                    event.preventDefault();
                    firstElement.focus();
                }
            });
        }
        const navigationCollapse = document.querySelector('body.app-shell > .navbar .navbar-collapse');
        if (navigationCollapse) {
            const originalNav = navigationCollapse.querySelector('.navbar-nav');
            const originalItems = originalNav ? [...originalNav.querySelectorAll('.nav-item')] : [];
            const homeLink = [...document.querySelectorAll('body.app-shell > .navbar .nav-link')]
                .find((link) => link.textContent.trim().toLocaleLowerCase('pl-PL') === 'strona główna');
            const baseUrl = homeLink
                ? new URL(homeLink.getAttribute('href'), document.baseURI)
                : new URL('./index.html', document.baseURI);

            const existingByLabel = new Map(originalItems.map((item) => {
                const link = item.querySelector('.nav-link');
                return [link?.textContent.trim().toLocaleLowerCase('pl-PL') || '', item];
            }));

            const sections = [
                {
                    title: 'Główne',
                    labels: ['strona główna', 'grafik', 'dodaj służbę', 'statystyki'],
                },
                {
                    title: 'Narzędzia',
                    labels: ['baza pojazdów', 'projekt grafiku'],
                },
                {
                    title: 'Informacje',
                    labels: ['komunikaty', 'historia służb'],
                },
                {
                    title: 'Konto',
                    labels: ['ustawienia', 'wyloguj'],
                },
            ];

            const makeLinkItem = (label, href) => {
                const item = document.createElement('li');
                item.className = 'nav-item';
                const link = document.createElement('a');
                link.className = 'nav-link';
                link.href = href;
                link.textContent = label;
                item.appendChild(link);
                return item;
            };

            const scheduleHistoryUrl = new URL('pages/historia-sluzb.html', baseUrl);
            const announcementsUrl = new URL('pages/komunikaty.html', baseUrl);

            if (!existingByLabel.has('projekt grafiku')) {
                existingByLabel.set('projekt grafiku', makeLinkItem('Projekt grafiku', new URL('pages/projekt-grafiku.html', baseUrl).href));
            }
            if (!existingByLabel.has('komunikaty')) {
                existingByLabel.set('komunikaty', makeLinkItem('Komunikaty', announcementsUrl.href));
            }
            if (!existingByLabel.has('historia służb')) {
                existingByLabel.set('historia służb', makeLinkItem('Historia służb', scheduleHistoryUrl.href));
            }

            const usedItems = new Set();
            navigationCollapse.replaceChildren();
            sections.forEach((section) => {
                const items = section.labels
                    .map((label) => existingByLabel.get(label))
                    .filter((item) => item && !usedItems.has(item));
                if (items.length === 0) return;
                items.forEach((item) => usedItems.add(item));

                const group = document.createElement('div');
                group.className = 'nav-menu-section';
                if (section.title === 'Konto') group.classList.add('nav-menu-section-account');
                const title = document.createElement('div');
                title.className = 'nav-menu-section-title';
                title.textContent = section.title;
                const list = document.createElement('ul');
                list.className = 'navbar-nav nav-menu-section-list';
                items.forEach((item) => list.appendChild(item));
                group.append(title, list);
                navigationCollapse.appendChild(group);
            });
        }

        const iconPaths = {
            'strona główna': 'fa-house',
            'grafik': 'fa-calendar-days',
            'dodaj służbę': 'fa-calendar-plus',
            'statystyki': 'fa-chart-simple',
            'baza pojazdów': 'fa-bus',
            'projekt grafiku': 'fa-calendar-check',
            'komunikaty': 'fa-bullhorn',
            'historia służb': 'fa-clock-rotate-left',
            'ustawienia': 'fa-gear',
            'wyloguj': 'fa-right-from-bracket',
        };
        document.querySelectorAll('body.app-shell > .navbar .navbar-nav .nav-link').forEach((link) => {
            if (link.querySelector('.nav-menu-icon')) return;
            const label = link.textContent.trim().toLocaleLowerCase('pl-PL');
            const icon = iconPaths[label];
            if (!icon) return;
            link.title = link.textContent.trim();
            link.setAttribute('aria-label', link.textContent.trim());
            if (label === 'dodaj służbę') {
                link.closest('.nav-item')?.classList.add('nav-item-primary');
            }
            const iconWrap = document.createElement('span');
            iconWrap.className = 'nav-menu-icon';
            iconWrap.setAttribute('aria-hidden', 'true');
            iconWrap.innerHTML = `<i class="fa-solid ${icon}" aria-hidden="true"></i>`;
            link.insertBefore(iconWrap, link.firstChild);
        });

        const desktopNavbar = document.querySelector('body.app-shell > .navbar.navbar-expand-lg.navbar-dark.bg-dark');
        const desktopBrand = desktopNavbar?.querySelector('.navbar-brand');
        const desktopCollapse = desktopNavbar?.querySelector('.navbar-collapse');
        if (desktopNavbar && desktopBrand && desktopCollapse && !desktopNavbar.querySelector('.nav-sidebar-toggle')) {
            desktopBrand.setAttribute('aria-label', desktopBrand.getAttribute('aria-label') || 'Graficon - strona główna');
            const sidebarToggle = document.createElement('button');
            sidebarToggle.type = 'button';
            sidebarToggle.className = 'nav-sidebar-toggle';
            sidebarToggle.setAttribute('aria-controls', desktopCollapse.id);
            sidebarToggle.innerHTML = '<i class="fa-solid fa-angles-left" aria-hidden="true"></i>';

            const setSidebarCollapsed = (isCollapsed, persist = false) => {
                document.body.classList.toggle('navigation-sidebar-collapsed', isCollapsed);
                sidebarToggle.setAttribute('aria-pressed', String(isCollapsed));
                sidebarToggle.setAttribute('aria-label', isCollapsed ? 'Rozwiń menu boczne' : 'Zwiń menu boczne');
                sidebarToggle.title = isCollapsed ? 'Rozwiń menu boczne' : 'Zwiń menu boczne';
                sidebarToggle.querySelector('i').className = `fa-solid ${isCollapsed ? 'fa-angles-right' : 'fa-angles-left'}`;
                if (persist) {
                    interfacePreferences = { ...interfacePreferences, navigationCollapsed: isCollapsed };
                    try {
                        localStorage.setItem('graficon-preferences', JSON.stringify(interfacePreferences));
                    } catch (error) {
                        console.error('Nie udało się zapisać ustawienia menu bocznego.', error);
                    }
                }
            };

            desktopCollapse.after(sidebarToggle);
            setSidebarCollapsed(interfacePreferences.navigationCollapsed === true);
            sidebarToggle.addEventListener('click', () => {
                setSidebarCollapsed(!document.body.classList.contains('navigation-sidebar-collapsed'), true);
            });
        }
    }

    const headingIconRules = [
        { pattern: /^(?:baza pojazdów|mój pojazd|szczegóły pojazdu|prowadzone wozy)/, icon: 'fa-bus' },
        { pattern: /^dodaj służbę/, icon: 'fa-calendar-plus' },
        { pattern: /^edytuj służbę/, icon: 'fa-pen-to-square' },
        { pattern: /^(?:szczegóły służby|służba serwisowa|najbliższa służba|najbliższe służby|ostatnie wykonywane służby)/, icon: 'fa-calendar-check' },
        { pattern: /^historia służb/, icon: 'fa-clock-rotate-left' },
        { pattern: /^projekt grafiku/, icon: 'fa-calendar-check' },
        { pattern: /^(?:grafik|najbliższe dni|dni pracujące|dni wolne|najbliższy dzień wolny)/, icon: 'fa-calendar-days' },
        { pattern: /^(?:statystyki|porównanie miesięcy)/, icon: 'fa-chart-simple' },
        { pattern: /^przewidywane kwoty/, icon: 'fa-coins' },
        { pattern: /^(?:godziny według firm|firmy zatrudniające)/, icon: 'fa-building' },
        { pattern: /^(?:godziny|czas pracy)/, icon: 'fa-clock' },
        { pattern: /^(?:komunikaty|ogłoszenia)/, icon: 'fa-bullhorn' },
        { pattern: /^(?:powiadomienia|przypomnienia)/, icon: 'fa-bell' },
        { pattern: /^(?:synchronizacja|ostatnia synchronizacja)/, icon: 'fa-rotate' },
        { pattern: /^(?:uwagi|najnowsze wpisy)/, icon: 'fa-note-sticky' },
        { pattern: /^(?:ustawienia|preferencje aplikacji)/, icon: 'fa-gear' },
        { pattern: /^dane konta|^załóż konto/, icon: 'fa-user' },
        { pattern: /^prywatność/, icon: 'fa-shield-halved' },
        { pattern: /^(?:zaloguj się|przejdź do aplikacji)/, icon: 'fa-right-to-bracket' },
        { pattern: /^(?:nie pamiętasz hasła|ustaw nowe hasło)/, icon: 'fa-key' },
        { pattern: /^import/, icon: 'fa-file-import' },
        { pattern: /^wsparcie dla różnych miast/, icon: 'fa-city' },
        { pattern: /^co nowego/, icon: 'fa-sparkles' },
    ];
    const actionIconRules = [
        { pattern: /^\+?\s*dodaj służbę/, icon: 'fa-calendar-plus' },
        { pattern: /^zapisz\b/, icon: 'fa-floppy-disk' },
        { pattern: /^importuj\b/, icon: 'fa-file-import' },
        { pattern: /^pobierz\b/, icon: 'fa-download' },
        { pattern: /^generuj pdf\b/, icon: 'fa-file-pdf' },
        { pattern: /^usuń\b/, icon: 'fa-trash-can' },
        { pattern: /^wyczyść\b/, icon: 'fa-broom' },
        { pattern: /^poprzednia\b/, icon: 'fa-chevron-left' },
        { pattern: /^następna\b/, icon: 'fa-chevron-right' },
        { pattern: /^dziś\b/, icon: 'fa-calendar-day' },
        { pattern: /^zaloguj się\b/, icon: 'fa-right-to-bracket' },
        { pattern: /^załóż konto\b/, icon: 'fa-user-plus' },
        { pattern: /^zmień hasło\b/, icon: 'fa-key' },
        { pattern: /^wyślij link resetujący\b/, icon: 'fa-paper-plane' },
        { pattern: /^włącz web push\b/, icon: 'fa-bell' },
        { pattern: /^wyłącz web push\b/, icon: 'fa-bell-slash' },
        { pattern: /^(?:anuluj|zamknij)\b/, icon: 'fa-xmark' },
        { pattern: /^wróć do grafiku\b/, icon: 'fa-arrow-left' },
        { pattern: /^przywróć szkic\b/, icon: 'fa-rotate-left' },
        { pattern: /^przygotuj podgląd\b/, icon: 'fa-eye' },
        { pattern: /^dodaj (?:firmę|uwagę)\b/, icon: 'fa-plus' },
        { pattern: /^szczegóły\b/, icon: 'fa-circle-info' },
    ];
    const addUiIcon = (element, iconName, iconClass) => {
        if (element.querySelector('i, svg')) return;
        const icon = document.createElement('i');
        icon.className = `fa-solid ${iconName} graficon-ui-icon ${iconClass}`;
        icon.setAttribute('aria-hidden', 'true');
        element.insertBefore(icon, element.firstChild);
    };
    const iconTargetSelector = 'h1, h2, h3, a.btn, button.btn';
    const decorateIconTarget = (element) => {
        const isHeading = element.matches('h1, h2, h3');
        const label = element.textContent.replace(/\s+/g, ' ').trim().toLocaleLowerCase('pl-PL');
        const rules = isHeading ? headingIconRules : actionIconRules;
        const rule = rules.find(({ pattern }) => pattern.test(label));
        if (rule) {
            addUiIcon(element, rule.icon, isHeading ? 'graficon-heading-icon' : 'graficon-action-icon');
        }
    };
    const decorateIconsIn = (root) => {
        if (root.nodeType === Node.ELEMENT_NODE && root.matches(iconTargetSelector)) {
            decorateIconTarget(root);
        }
        root.querySelectorAll?.(iconTargetSelector).forEach(decorateIconTarget);
    };
    decorateIconsIn(document.body);

    const iconObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            const target = mutation.target.nodeType === Node.ELEMENT_NODE
                ? mutation.target
                : mutation.target.parentElement;
            if (target?.matches(iconTargetSelector)) decorateIconTarget(target);
            mutation.addedNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) decorateIconsIn(node);
            });
        });
    });
    iconObserver.observe(document.body, { childList: true, subtree: true });

    if (navigationBars.length > 0) {
        let isCompact = false;
        let isQueued = false;

        // Histereza zapobiega miganiu: zmniejszenie paska zmienia wysokość strony i pozycję przewijania.
        const updateNavigation = () => {
            isQueued = false;
            if (desktopNavigation.matches) {
                navigationBars.forEach((navigationBar) => navigationBar.classList.remove('navbar-compact'));
                isCompact = false;
                return;
            }
            const scrollY = window.scrollY;
            const next = isCompact ? scrollY > 10 : scrollY > 80;
            if (next === isCompact) {
                return;
            }
            isCompact = next;
            navigationBars.forEach((navigationBar) => {
                navigationBar.classList.toggle('navbar-compact', isCompact);
            });
        };

        const queueUpdate = () => {
            if (!isQueued) {
                isQueued = true;
                window.requestAnimationFrame(updateNavigation);
            }
        };

        window.addEventListener('scroll', queueUpdate, { passive: true });
        updateNavigation();
    }

    let confirmationModal;
    let confirmationResolve;
    let confirmationAccepted = false;
    const showConfirmation = ({ title, message, confirmText, confirmClass }) => {
        if (!window.bootstrap || !window.bootstrap.Modal) {
            return Promise.reject(new Error('Nie można otworzyć okna potwierdzenia.'));
        }

        let modalElement = document.getElementById('graficon-confirm-modal');
        if (!modalElement) {
            modalElement = document.createElement('div');
            modalElement.id = 'graficon-confirm-modal';
            modalElement.className = 'modal fade';
            modalElement.tabIndex = -1;
            modalElement.setAttribute('aria-labelledby', 'graficon-confirm-title');
            modalElement.setAttribute('aria-describedby', 'graficon-confirm-message');
            modalElement.innerHTML = `
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h2 id="graficon-confirm-title" class="modal-title fs-5"></h2>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Zamknij"></button>
                        </div>
                        <div class="modal-body" id="graficon-confirm-message"></div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-outline-light" data-bs-dismiss="modal">Anuluj</button>
                            <button type="button" class="btn" data-confirm-action></button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(modalElement);
            modalElement.addEventListener('hidden.bs.modal', () => {
                if (confirmationResolve) {
                    confirmationResolve(confirmationAccepted);
                    confirmationResolve = null;
                }
            });
            modalElement.querySelector('[data-confirm-action]').addEventListener('click', () => {
                confirmationAccepted = true;
                confirmationModal.hide();
            });
            confirmationModal = new window.bootstrap.Modal(modalElement);
        }

        if (confirmationResolve) {
            return Promise.reject(new Error('Okno potwierdzenia jest już otwarte.'));
        }

        modalElement.querySelector('#graficon-confirm-title').textContent = title;
        modalElement.querySelector('#graficon-confirm-message').textContent = message;
        const confirmButton = modalElement.querySelector('[data-confirm-action]');
        confirmButton.className = `btn ${confirmClass}`;
        confirmButton.textContent = confirmText;
        confirmationAccepted = false;
        return new Promise((resolve) => {
            confirmationResolve = resolve;
            confirmationModal.show();
        });
    };

    window.graficonConfirm = (options = {}) => showConfirmation({
        title: options.title || 'Potwierdź działanie',
        message: options.message || 'Czy chcesz kontynuować?',
        confirmText: options.confirmText || 'Kontynuuj',
        confirmClass: options.confirmClass || 'btn-primary',
    });

    const setButtonBusy = (button, label) => {
        if (!button || button.disabled) {
            return false;
        }
        button.dataset.originalLabel = button.textContent.trim();
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.setAttribute('aria-live', 'polite');
        const spinner = document.createElement('span');
        spinner.className = 'spinner-border spinner-border-sm me-2';
        spinner.setAttribute('aria-hidden', 'true');
        button.replaceChildren(spinner, document.createTextNode(label));
        return true;
    };
    window.graficonSetButtonBusy = setButtonBusy;
    window.graficonResetButton = (button) => {
        if (!button || !button.hasAttribute('aria-busy')) {
            return;
        }
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.removeAttribute('aria-live');
        button.textContent = button.dataset.originalLabel || '';
        delete button.dataset.originalLabel;
    };

    const draftTimers = new WeakMap();
    window.graficonDrafts = {
        bind(form, key) {
            const panel = form.querySelector('[data-draft-panel]');
            const message = panel?.querySelector('[data-draft-message]');
            const restoreButton = panel?.querySelector('[data-draft-restore]');
            const discardButton = panel?.querySelector('[data-draft-discard]');
            if (!panel || !message || !restoreButton || !discardButton) {
                throw new Error('Brakuje elementów interfejsu szkicu formularza.');
            }

            const fields = Array.from(form.elements).filter((field) => (
                (field instanceof HTMLInputElement
                    && !['button', 'submit', 'reset', 'file', 'password', 'hidden'].includes(field.type))
                || field instanceof HTMLSelectElement
                || field instanceof HTMLTextAreaElement
            ));
            const getDraft = () => {
                const rawDraft = sessionStorage.getItem(key);
                if (!rawDraft) return null;
                const draft = JSON.parse(rawDraft);
                if (!draft || typeof draft.values !== 'object' || !Number.isFinite(draft.savedAt)) {
                    throw new Error('Szkic formularza ma nieprawidłowy format.');
                }
                return draft;
            };
            const getValues = () => Object.fromEntries(fields
                .filter((field) => field.id && !field.disabled)
                .map((field) => [
                    field.id,
                    field instanceof HTMLInputElement && field.type === 'checkbox'
                        ? { checked: field.checked }
                        : { value: field.value },
                ]));
            const renderStatus = (text, visible = true) => {
                message.textContent = text;
                panel.classList.toggle('d-none', !visible);
            };
            const showSavedDraft = () => {
                let draft;
                try {
                    draft = getDraft();
                } catch (error) {
                    console.error('Nie udało się odczytać szkicu formularza.', error);
                    renderStatus('Nie można odczytać szkicu. Usuń go i wprowadź dane ponownie.');
                    restoreButton.classList.add('d-none');
                    discardButton.classList.remove('d-none');
                    return;
                }
                if (!draft) {
                    renderStatus('', false);
                    return;
                }
                const savedAt = new Date(draft.savedAt).toLocaleTimeString('pl-PL', {
                    hour: '2-digit',
                    minute: '2-digit',
                });
                renderStatus(`Znaleziono szkic z godz. ${savedAt}. Możesz go przywrócić lub usunąć.`);
                restoreButton.classList.remove('d-none');
                discardButton.classList.remove('d-none');
            };
            const saveDraft = () => {
                const values = getValues();
                try {
                    if (Object.values(values).every((entry) => (
                        typeof entry.checked === 'boolean' ? !entry.checked : entry.value === ''
                    ))) {
                        sessionStorage.removeItem(key);
                        restoreButton.classList.add('d-none');
                        discardButton.classList.add('d-none');
                        renderStatus('Szkic zostanie zapisany automatycznie w tej karcie.', true);
                        return;
                    }
                    sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), values }));
                    restoreButton.classList.add('d-none');
                    discardButton.classList.add('d-none');
                    renderStatus('Szkic zapisany w tej karcie.');
                } catch (error) {
                    console.error('Nie udało się zapisać szkicu formularza.', error);
                    renderStatus('Nie udało się zapisać szkicu. Pozostaw tę kartę otwartą, aby nie utracić danych.');
                }
            };

            showSavedDraft();
            form.addEventListener('input', () => {
                window.clearTimeout(draftTimers.get(form));
                draftTimers.set(form, window.setTimeout(saveDraft, 300));
            });
            form.addEventListener('change', () => {
                window.clearTimeout(draftTimers.get(form));
                saveDraft();
            });
            restoreButton.addEventListener('click', () => {
                let draft;
                try {
                    draft = getDraft();
                } catch (error) {
                    console.error('Nie udało się przywrócić szkicu formularza.', error);
                    renderStatus('Nie można odczytać szkicu. Usuń go i wprowadź dane ponownie.');
                    restoreButton.classList.add('d-none');
                    return;
                }
                if (!draft) {
                    renderStatus('Nie znaleziono szkicu do przywrócenia.');
                    restoreButton.classList.add('d-none');
                    discardButton.classList.add('d-none');
                    return;
                }
                fields.forEach((field) => {
                    const value = draft.values[field.id];
                    if (!value || field.disabled) return;
                    if (field instanceof HTMLInputElement && field.type === 'checkbox') {
                        field.checked = value.checked === true;
                    } else if (typeof value.value === 'string') {
                        field.value = value.value;
                    }
                    field.dispatchEvent(new Event('input', { bubbles: true }));
                    field.dispatchEvent(new Event('change', { bubbles: true }));
                });
                renderStatus('Przywrócono zapisany szkic.');
                restoreButton.classList.add('d-none');
                discardButton.classList.add('d-none');
            });
            discardButton.addEventListener('click', () => {
                try {
                    sessionStorage.removeItem(key);
                } catch (error) {
                    console.error('Nie udało się usunąć szkicu formularza.', error);
                    renderStatus('Nie udało się usunąć szkicu.');
                    return;
                }
                restoreButton.classList.add('d-none');
                discardButton.classList.add('d-none');
                renderStatus('Szkic został usunięty.');
            });
            return {
                clear() {
                    window.clearTimeout(draftTimers.get(form));
                    sessionStorage.removeItem(key);
                    restoreButton.classList.add('d-none');
                    discardButton.classList.add('d-none');
                    renderStatus('Szkic został usunięty.', false);
                },
            };
        },
        clear(key) {
            sessionStorage.removeItem(key);
        },
    };
    window.graficonRecentValues = {
        bind(form, fieldIds, statusElement) {
            const updateStatus = (text, isError = false) => {
                if (!statusElement) return;
                statusElement.textContent = text;
                statusElement.classList.toggle('text-danger', isError);
            };
            const readValues = (fieldId) => {
                const stored = localStorage.getItem(`graficon-recent-values:${fieldId}`);
                if (!stored) return [];
                const values = JSON.parse(stored);
                if (!Array.isArray(values) || values.some((value) => typeof value !== 'string')) {
                    throw new Error('Zapisane podpowiedzi mają nieprawidłowy format.');
                }
                return values.slice(0, 10);
            };
            const fields = fieldIds
                .map((fieldId) => form.querySelector(`#${CSS.escape(fieldId)}`))
                .filter((field) => field instanceof HTMLInputElement && field.type !== 'password');
            const datalists = new Map();
            const suggestionPanels = new Map();
            const recentValuesByField = new Map();
            const renderSuggestions = (field, panel, values) => {
                panel.replaceChildren();
                if (field.disabled || field.readOnly || values.length === 0) return;

                const label = document.createElement('span');
                label.className = 'recent-value-suggestions-label';
                label.textContent = 'Ostatnio używane';
                panel.appendChild(label);
                values.slice(0, 3).forEach((value) => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'recent-value-suggestion';
                    button.textContent = value;
                    button.setAttribute('aria-label', `Wstaw wartość: ${value}`);
                    button.addEventListener('click', () => {
                        field.value = value;
                        field.dispatchEvent(new Event('input', { bubbles: true }));
                        field.dispatchEvent(new Event('change', { bubbles: true }));
                        field.focus();
                    });
                    panel.appendChild(button);
                });
            };
            try {
                fields.forEach((field) => {
                    const datalist = document.createElement('datalist');
                    datalist.id = `recent-values-${field.id}`;
                    field.setAttribute('list', datalist.id);
                    form.appendChild(datalist);
                    datalists.set(field.id, datalist);
                    const recentValues = readValues(field.id);
                    recentValuesByField.set(field.id, recentValues);
                    recentValues.forEach((value) => {
                        const option = document.createElement('option');
                        option.value = value;
                        datalist.appendChild(option);
                    });

                    const wrapper = field.closest('.service-form-field') || field.parentElement;
                    const panel = document.createElement('div');
                    panel.className = 'recent-value-suggestions';
                    panel.setAttribute('role', 'group');
                    panel.setAttribute(
                        'aria-label',
                        `Ostatnie wartości dla pola ${field.labels?.[0]?.textContent.trim() || field.id}`
                    );
                    wrapper.classList.add('recent-value-field-wrapper');
                    wrapper.appendChild(panel);
                    suggestionPanels.set(field.id, panel);
                    field.addEventListener('focus', () => {
                        renderSuggestions(field, panel, recentValuesByField.get(field.id) || []);
                    });
                });
            } catch (error) {
                console.error('Nie udało się odczytać ostatnio używanych wartości.', error);
                updateStatus('Nie udało się odczytać podpowiedzi z tej przeglądarki.', true);
                return;
            }

            const saveField = (field) => {
                const value = field.value.trim();
                if (!value) return;
                try {
                    const values = readValues(field.id)
                        .filter((savedValue) => savedValue.toLocaleLowerCase('pl-PL') !== value.toLocaleLowerCase('pl-PL'));
                    values.unshift(value);
                    const recentValues = values.slice(0, 10);
                    localStorage.setItem(`graficon-recent-values:${field.id}`, JSON.stringify(recentValues));
                    recentValuesByField.set(field.id, recentValues);
                    const datalist = datalists.get(field.id);
                    datalist.replaceChildren();
                    recentValues.forEach((recentValue) => {
                        const option = document.createElement('option');
                        option.value = recentValue;
                        datalist.appendChild(option);
                    });
                    renderSuggestions(field, suggestionPanels.get(field.id), recentValues);
                } catch (error) {
                    console.error('Nie udało się zapisać ostatnio używanych wartości.', error);
                    updateStatus('Nie udało się zapisać podpowiedzi. Sprawdź ustawienia przeglądarki.', true);
                }
            };

            fields.forEach((field) => {
                field.addEventListener('change', () => saveField(field));
            });
            form.addEventListener('submit', () => fields.forEach(saveField), true);
        },
    };

    document.addEventListener('invalid', (event) => {
        const form = event.target instanceof Element
            ? event.target.closest('form[data-inline-validation]')
            : null;
        if (form) form.classList.add('was-validated');
    }, true);

    document.addEventListener('focusin', (event) => {
        const field = event.target;
        if (!(field instanceof HTMLElement)
            || !field.matches('.service-form-section input, .service-form-section select, .service-form-section textarea')
            || !window.matchMedia('(max-width: 767.98px)').matches) {
            return;
        }

        const form = field.closest('form');
        const actions = form?.querySelector('.service-form-actions');
        if (!actions) return;

        window.requestAnimationFrame(() => {
            if (!field.isConnected || document.activeElement !== field) return;
            const fieldBounds = field.getBoundingClientRect();
            const actionsTop = actions.getBoundingClientRect().top;
            const navigationTop = document.querySelector('.mobile-bottom-nav')?.getBoundingClientRect().top
                ?? window.innerHeight;
            if (fieldBounds.bottom > Math.min(actionsTop, navigationTop) || fieldBounds.top < 0) {
                field.scrollIntoView({ block: 'center', inline: 'nearest' });
            }
        });
    }, true);

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement) || !form.dataset.submittingLabel) {
            return;
        }
        const button = event.submitter || form.querySelector('button[type="submit"], input[type="submit"]');
        if (button instanceof HTMLButtonElement) {
            setButtonBusy(button, form.dataset.submittingLabel);
        } else if (button instanceof HTMLInputElement) {
            button.disabled = true;
            button.setAttribute('aria-busy', 'true');
        }
    }, true);

    const formBaselines = new WeakMap();
    const dirtyForms = new Set();
    let allowNavigation = false;

    const getTrackedForm = (target) => (
        target instanceof Element ? target.closest('form[data-confirm-unsaved]') : null
    );
    const getFormSnapshot = (form) => JSON.stringify(Array.from(form.elements)
        .filter((element) => (
            element instanceof HTMLInputElement
            || element instanceof HTMLSelectElement
            || element instanceof HTMLTextAreaElement
        ))
        .map((element) => {
            let value;
            if (element instanceof HTMLInputElement && element.type === 'file') {
                value = Array.from(element.files || []).map((file) => `${file.name}:${file.size}:${file.lastModified}`);
            } else if (element instanceof HTMLInputElement && ['checkbox', 'radio'].includes(element.type)) {
                value = element.checked ? element.value : null;
            } else if (element instanceof HTMLSelectElement && element.multiple) {
                value = Array.from(element.selectedOptions).map((option) => option.value);
            } else {
                value = element.value;
            }
            return [element.name || element.id, element.type, value, element.disabled];
        }));
    const refreshDirtyState = (form) => {
        if (!formBaselines.has(form)) {
            formBaselines.set(form, getFormSnapshot(form));
        }
        if (getFormSnapshot(form) === formBaselines.get(form)) {
            dirtyForms.delete(form);
        } else {
            dirtyForms.add(form);
        }
    };
    const markFormSaved = (form) => {
        if (!form) {
            return;
        }
        formBaselines.set(form, getFormSnapshot(form));
        dirtyForms.delete(form);
    };
    const hasUnsavedChanges = () => (
        dirtyForms.size > 0 || document.body.dataset.projectDirty === 'true'
    );
    const confirmLeaving = () => window.graficonConfirm({
        title: 'Niezapisane zmiany',
        message: 'Masz niezapisane zmiany. Opuścić stronę bez zapisywania?',
        confirmText: 'Opuść stronę',
        confirmClass: 'btn-danger',
    });

    document.addEventListener('focusin', (event) => {
        const form = getTrackedForm(event.target);
        if (form && !dirtyForms.has(form)) {
            formBaselines.set(form, getFormSnapshot(form));
        }
    }, true);
    document.addEventListener('input', (event) => {
        const form = getTrackedForm(event.target);
        if (form) {
            refreshDirtyState(form);
        }
    }, true);
    document.addEventListener('change', (event) => {
        const form = getTrackedForm(event.target);
        if (form) {
            refreshDirtyState(form);
        }
    }, true);
    document.addEventListener('click', (event) => {
        const form = getTrackedForm(event.target);
        const button = event.target instanceof Element
            ? event.target.closest('button:not([type]), button[type="button"]')
            : null;
        if (form && button) {
            if (!formBaselines.has(form)) {
                formBaselines.set(form, getFormSnapshot(form));
            }
            window.setTimeout(() => refreshDirtyState(form), 0);
        }
    }, true);
    document.addEventListener('submit', (event) => {
        const form = getTrackedForm(event.target);
        if (form && !form.hasAttribute('data-unsaved-async')) {
            markFormSaved(form);
        }
    }, true);

    window.graficonMarkFormSaved = markFormSaved;
    document.addEventListener('click', async (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }
        if (allowNavigation) {
            return;
        }
        const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
        if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) {
            return;
        }
        const destination = new URL(link.href, window.location.href);
        if (
            destination.origin === window.location.origin
            && destination.pathname === window.location.pathname
            && destination.search === window.location.search
        ) {
            return;
        }
        if (!hasUnsavedChanges()) {
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        try {
            if (!await confirmLeaving()) {
                return;
            }
            allowNavigation = true;
            link.click();
            window.setTimeout(() => {
                allowNavigation = false;
            }, 1000);
        } catch (error) {
            console.error('Nie udało się potwierdzić opuszczenia strony.', error);
        }
    }, true);

    window.addEventListener('beforeunload', (event) => {
        if (!hasUnsavedChanges() || allowNavigation) {
            return;
        }
        event.preventDefault();
        event.returnValue = '';
    });
    window.addEventListener('pageshow', () => {
        allowNavigation = false;
    });
})();
