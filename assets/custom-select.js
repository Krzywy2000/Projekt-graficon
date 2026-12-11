(() => {
    'use strict';

    const recordsBySelect = new WeakMap();
    const records = new Set();
    let activeRecord = null;
    let nextSelectId = 0;
    let initialized = false;

    const getOptionDisabled = (option) => (
        option.disabled
        || (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)
    );

    const isOptionAvailable = (select, index) => {
        const option = select.options[index];
        return Boolean(option && !option.hidden && !getOptionDisabled(option));
    };

    const getAccessibleName = (select) => {
        const ariaLabel = select.getAttribute('aria-label');
        if (ariaLabel) return ariaLabel;

        const labelledBy = select.getAttribute('aria-labelledby');
        if (labelledBy) {
            const labelText = labelledBy
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent.trim() || '')
                .filter(Boolean)
                .join(' ');
            if (labelText) return labelText;
        }

        const labels = Array.from(select.labels || [])
            .map((label) => label.textContent.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
        return labels.join(' ') || select.id || 'Wybierz opcję';
    };

    const getPlaceholder = (select) => select.dataset.placeholder || 'Wybierz opcję';

    const updateActiveOption = (record) => {
        const { activeIndex, trigger, optionElements } = record;
        optionElements.forEach((element, index) => {
            const optionIndex = Number(element.dataset.optionIndex);
            const isActive = optionIndex === activeIndex;
            element.classList.toggle('is-active', isActive);
            if (isActive) {
                trigger.setAttribute('aria-activedescendant', element.id);
                element.scrollIntoView({ block: 'nearest' });
            }
        });

        if (!optionElements.some((element) => Number(element.dataset.optionIndex) === activeIndex)) {
            trigger.removeAttribute('aria-activedescendant');
        }
    };

    const renderOptions = (record) => {
        const { select, menu } = record;
        const fragment = document.createDocumentFragment();
        const optionElements = [];
        let currentGroup = null;

        Array.from(select.options).forEach((option, index) => {
            const group = option.parentElement instanceof HTMLOptGroupElement
                ? option.parentElement
                : null;

            if (group && group !== currentGroup) {
                currentGroup = group;
                if (group.label) {
                    const heading = document.createElement('div');
                    heading.className = 'graficon-select-group';
                    heading.setAttribute('role', 'presentation');
                    heading.textContent = group.label;
                    fragment.appendChild(heading);
                }
            } else if (!group) {
                currentGroup = null;
            }

            if (option.hidden || (group && group.hidden)) return;

            const item = document.createElement('div');
            item.className = 'graficon-select-option';
            item.id = `${menu.id}-option-${index}`;
            item.dataset.optionIndex = String(index);
            item.setAttribute('role', 'option');
            item.setAttribute('aria-selected', String(index === select.selectedIndex));
            item.setAttribute('aria-disabled', String(getOptionDisabled(option)));
            item.textContent = option.textContent.trim() || '\u00a0';
            fragment.appendChild(item);
            optionElements.push(item);
        });

        menu.replaceChildren(fragment);
        record.optionElements = optionElements;
    };

    const update = (record) => {
        const { select, wrapper, trigger, value } = record;
        const selectedOption = select.options[select.selectedIndex] || null;
        const selectedText = selectedOption ? selectedOption.textContent.trim() : '';
        const placeholder = getPlaceholder(select);
        const isPlaceholder = !selectedOption
            || (select.required && selectedOption.value === '')
            || getOptionDisabled(selectedOption);
        const disabled = select.matches(':disabled');

        if (disabled && record.open) close(record);

        wrapper.classList.toggle('graficon-select-auto', select.classList.contains('w-auto'));
        wrapper.classList.toggle('graficon-select-sm', select.classList.contains('form-select-sm'));
        wrapper.classList.toggle('ms-lg-auto', select.classList.contains('ms-lg-auto'));
        wrapper.classList.toggle('d-none', select.classList.contains('d-none'));
        trigger.disabled = disabled;
        trigger.setAttribute('aria-disabled', String(disabled));
        trigger.setAttribute('aria-expanded', String(record.open));
        trigger.setAttribute('aria-valuetext', selectedText || placeholder);
        trigger.classList.toggle(
            'is-invalid',
            record.invalid || select.classList.contains('is-invalid')
        );

        if (select.required) {
            trigger.setAttribute('aria-required', 'true');
        } else {
            trigger.removeAttribute('aria-required');
        }

        if (record.invalid || select.classList.contains('is-invalid')) {
            trigger.setAttribute('aria-invalid', 'true');
        } else {
            trigger.removeAttribute('aria-invalid');
        }

        const describedBy = select.getAttribute('aria-describedby');
        if (describedBy) {
            trigger.setAttribute('aria-describedby', describedBy);
        } else {
            trigger.removeAttribute('aria-describedby');
        }

        value.textContent = selectedText || placeholder;
        value.classList.toggle('is-placeholder', isPlaceholder);

        if (record.open) {
            renderOptions(record);
            updateActiveOption(record);
        }
    };

    const positionMenu = (record) => {
        const { menu, trigger } = record;
        const triggerRect = trigger.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;
        const viewportHeight = window.innerHeight;
        const gap = 6;
        const width = Math.min(Math.max(triggerRect.width, 200), viewportWidth - 16);
        const left = Math.max(8, Math.min(triggerRect.left, viewportWidth - width - 8));
        const spaceBelow = viewportHeight - triggerRect.bottom - gap - 8;
        const spaceAbove = triggerRect.top - gap - 8;
        const maxHeight = Math.max(80, Math.min(320, Math.max(spaceBelow, spaceAbove)));

        menu.style.width = `${width}px`;
        menu.style.maxHeight = `${maxHeight}px`;
        menu.style.left = `${left}px`;
        menu.style.top = '0px';

        const menuHeight = menu.getBoundingClientRect().height;
        const openAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;
        const top = openAbove
            ? Math.max(8, triggerRect.top - menuHeight - gap)
            : Math.min(triggerRect.bottom + gap, viewportHeight - menuHeight - 8);

        menu.classList.toggle('is-above', openAbove);
        menu.style.top = `${top}px`;
    };

    const close = (record) => {
        if (!record || !record.open) return;

        record.open = false;
        record.menu.hidden = true;
        record.trigger.setAttribute('aria-expanded', 'false');
        record.trigger.removeAttribute('aria-activedescendant');
        record.wrapper.classList.remove('is-open');
        if (activeRecord === record) activeRecord = null;
    };

    const open = (record) => {
        if (record.open || record.select.matches(':disabled')) return;
        if (activeRecord) close(activeRecord);

        record.open = true;
        activeRecord = record;
        record.wrapper.classList.add('is-open');
        record.menu.hidden = false;
        update(record);
        positionMenu(record);

        const selectedIndex = record.select.selectedIndex;
        record.activeIndex = isOptionAvailable(record.select, selectedIndex)
            ? selectedIndex
            : Array.from(record.select.options).findIndex((option, index) => (
                isOptionAvailable(record.select, index)
            ));
        updateActiveOption(record);
    };

    const choose = (record, index) => {
        if (!isOptionAvailable(record.select, index)) return;

        const oldIndex = record.select.selectedIndex;
        record.select.selectedIndex = index;
        record.invalid = !record.select.checkValidity();
        update(record);
        close(record);
        record.trigger.focus({ preventScroll: true });

        if (oldIndex !== index) {
            record.select.dispatchEvent(new Event('input', { bubbles: true }));
            record.select.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    const moveActive = (record, direction) => {
        const available = Array.from(record.select.options)
            .map((option, index) => index)
            .filter((index) => isOptionAvailable(record.select, index));
        if (!available.length) return;

        const currentPosition = available.indexOf(record.activeIndex);
        const start = currentPosition < 0
            ? (direction > 0 ? -1 : 0)
            : currentPosition;
        const nextPosition = (start + direction + available.length) % available.length;
        record.activeIndex = available[nextPosition];
        updateActiveOption(record);
    };

    const moveToBoundary = (record, isLast) => {
        const available = Array.from(record.select.options)
            .map((option, index) => index)
            .filter((index) => isOptionAvailable(record.select, index));
        if (!available.length) return;

        record.activeIndex = isLast ? available[available.length - 1] : available[0];
        updateActiveOption(record);
    };

    const handleKeydown = (record, event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!record.open) {
                open(record);
            } else {
                moveActive(record, event.key === 'ArrowDown' ? 1 : -1);
            }
            return;
        }

        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            if (!record.open) open(record);
            moveToBoundary(record, event.key === 'End');
            return;
        }

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (record.open) {
                choose(record, record.activeIndex);
            } else {
                open(record);
            }
            return;
        }

        if (event.key === 'Escape' && record.open) {
            event.preventDefault();
            close(record);
            return;
        }

        if (event.key === 'Tab') {
            close(record);
            return;
        }

        if (event.key.length !== 1 || /\s/.test(event.key)) return;
        record.typeahead += event.key.toLocaleLowerCase();
        window.clearTimeout(record.typeaheadTimer);
        record.typeaheadTimer = window.setTimeout(() => {
            record.typeahead = '';
        }, 700);

        const available = Array.from(record.select.options)
            .map((option, index) => index)
            .filter((index) => isOptionAvailable(record.select, index));
        if (!available.length) return;

        const currentPosition = available.indexOf(record.activeIndex);
        const start = currentPosition < 0 ? 0 : (currentPosition + 1) % available.length;
        const ordered = available.slice(start).concat(available.slice(0, start));
        const matchingIndex = ordered.find((index) => (
            record.select.options[index].textContent.trim().toLocaleLowerCase()
                .startsWith(record.typeahead)
        ));
        if (matchingIndex === undefined) return;

        event.preventDefault();
        if (!record.open) open(record);
        record.activeIndex = matchingIndex;
        updateActiveOption(record);
    };

    const enhance = (select) => {
        if (recordsBySelect.has(select) || select.multiple || select.size > 1) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'graficon-select';
        const nativeWidth = select.getBoundingClientRect().width;
        if (nativeWidth > 0) {
            wrapper.style.setProperty('--graficon-select-auto-width', `${nativeWidth}px`);
        }

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'graficon-select-trigger';
        trigger.id = `graficon-select-${++nextSelectId}`;
        trigger.setAttribute('role', 'combobox');
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-controls', `${trigger.id}-listbox`);
        trigger.setAttribute('aria-label', getAccessibleName(select));
        trigger.setAttribute('aria-expanded', 'false');
        if (select.title) trigger.title = select.title;
        if (select.hasAttribute('tabindex')) trigger.tabIndex = select.tabIndex;

        const value = document.createElement('span');
        value.className = 'graficon-select-value';
        const arrow = document.createElement('span');
        arrow.className = 'graficon-select-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        trigger.append(value, arrow);

        const menu = document.createElement('div');
        menu.className = 'graficon-select-menu';
        menu.id = `${trigger.id}-listbox`;
        menu.setAttribute('role', 'listbox');
        menu.setAttribute('aria-label', getAccessibleName(select));
        menu.hidden = true;

        const record = {
            select,
            wrapper,
            trigger,
            value,
            menu,
            open: false,
            invalid: false,
            activeIndex: -1,
            optionElements: [],
            typeahead: '',
            typeaheadTimer: 0,
            observer: null,
        };
        recordsBySelect.set(select, record);
        records.add(record);

        select.before(wrapper);
        wrapper.append(select, trigger);
        document.body.appendChild(menu);
        select.classList.add('graficon-select-native');
        select.setAttribute('aria-hidden', 'true');
        select.tabIndex = -1;

        trigger.addEventListener('click', () => {
            if (record.open) close(record);
            else open(record);
        });
        trigger.addEventListener('keydown', (event) => handleKeydown(record, event));
        menu.addEventListener('click', (event) => {
            const item = event.target.closest('.graficon-select-option');
            if (!item || item.getAttribute('aria-disabled') === 'true') return;
            choose(record, Number(item.dataset.optionIndex));
        });
        menu.addEventListener('pointermove', (event) => {
            if (event.pointerType === 'touch') return;
            const item = event.target.closest('.graficon-select-option');
            if (!item || item.getAttribute('aria-disabled') === 'true') return;
            record.activeIndex = Number(item.dataset.optionIndex);
            updateActiveOption(record);
        });
        select.addEventListener('change', () => {
            record.invalid = !select.checkValidity();
            update(record);
        });
        select.addEventListener('input', () => update(record));
        select.addEventListener('invalid', (event) => {
            event.preventDefault();
            record.invalid = true;
            update(record);
            trigger.focus({ preventScroll: true });
            open(record);
        });

        record.observer = new MutationObserver(() => update(record));
        record.observer.observe(select, {
            attributes: true,
            attributeFilter: [
                'aria-describedby',
                'aria-label',
                'aria-labelledby',
                'class',
                'disabled',
                'hidden',
                'label',
                'required',
                'selected',
                'title',
                'value',
            ],
            childList: true,
            subtree: true,
        });

        update(record);
    };

    const refresh = (select) => {
        const record = recordsBySelect.get(select);
        if (record) update(record);
    };

    const focus = (select) => {
        const record = recordsBySelect.get(select);
        if (record) record.trigger.focus();
        else select.focus();
    };

    const refreshAll = () => {
        records.forEach(update);
    };

    const scan = (node) => {
        if (node instanceof HTMLSelectElement) enhance(node);
        if (node.querySelectorAll) {
            node.querySelectorAll('select').forEach(enhance);
        }
    };

    const cleanupRemoved = () => {
        records.forEach((record) => {
            if (record.select.isConnected) return;
            close(record);
            record.menu.remove();
            record.observer.disconnect();
            window.clearTimeout(record.typeaheadTimer);
            records.delete(record);
            recordsBySelect.delete(record.select);
        });
    };

    const initialize = () => {
        if (initialized || !document.body) return;
        initialized = true;
        scan(document.body);

        const documentObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach(scan);
                if (mutation.type === 'attributes' && mutation.attributeName === 'disabled') {
                    refreshAll();
                }
            });
            cleanupRemoved();
        });
        documentObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['disabled'],
            childList: true,
            subtree: true,
        });

        document.addEventListener('pointerdown', (event) => {
            if (!activeRecord) return;
            if (activeRecord.trigger.contains(event.target) || activeRecord.menu.contains(event.target)) {
                return;
            }
            close(activeRecord);
        });
        document.addEventListener('click', (event) => {
            if (!(event.target instanceof Element)) return;
            const label = event.target.closest('label[for]');
            if (!label) return;
            const associatedSelect = document.getElementById(label.htmlFor);
            const record = associatedSelect && recordsBySelect.get(associatedSelect);
            if (!record) return;
            event.preventDefault();
            record.trigger.focus({ preventScroll: true });
        }, true);
        document.addEventListener('reset', (event) => {
            window.setTimeout(() => {
                records.forEach((record) => {
                    if (record.select.form === event.target) {
                        record.invalid = false;
                        update(record);
                    }
                });
            }, 0);
        }, true);
        window.addEventListener('popstate', () => window.setTimeout(refreshAll, 0));
        window.addEventListener('pageshow', refreshAll);
        window.addEventListener('resize', () => {
            if (activeRecord) positionMenu(activeRecord);
        });
        window.addEventListener('scroll', () => {
            if (activeRecord) positionMenu(activeRecord);
        }, true);
        document.addEventListener('DOMContentLoaded', refreshAll, { once: true });
    };

    window.GraficonCustomSelect = { focus, refresh, refreshAll };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
