(() => {
    const setBusy = (container, isBusy) => {
        if (isBusy) {
            container.setAttribute('aria-busy', 'true');
        } else {
            container.removeAttribute('aria-busy');
        }
    };

    const createRetryButton = (retry) => {
        if (typeof retry !== 'function') {
            return null;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-outline-light btn-sm text-nowrap app-data-state-retry';
        button.textContent = 'Spróbuj ponownie';
        button.addEventListener('click', retry);
        return button;
    };

    const showTableLoading = (body, columnCount, message) => {
        setBusy(body, true);
        body.replaceChildren();

        const statusRow = document.createElement('tr');
        statusRow.className = 'data-state-row';
        const statusCell = document.createElement('td');
        statusCell.colSpan = columnCount;
        const status = document.createElement('div');
        status.className = 'd-flex align-items-center gap-2 text-body-secondary app-data-state app-data-state-loading';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        const spinner = document.createElement('span');
        spinner.className = 'spinner-border spinner-border-sm';
        spinner.setAttribute('aria-hidden', 'true');
        const statusText = document.createElement('span');
        statusText.textContent = message;
        status.append(spinner, statusText);
        statusCell.appendChild(status);
        statusRow.appendChild(statusCell);
        body.appendChild(statusRow);

        for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
            const row = document.createElement('tr');
            row.className = 'data-state-row app-data-state-skeleton';
            row.setAttribute('aria-hidden', 'true');
            const cell = document.createElement('td');
            cell.colSpan = columnCount;
            const placeholder = document.createElement('span');
            placeholder.className = `placeholder bg-secondary rounded app-data-state-skeleton-line col-${rowIndex === 1 ? 7 : 10}`;
            cell.appendChild(placeholder);
            row.appendChild(cell);
            body.appendChild(row);
        }
    };

    const showTableError = (body, columnCount, message, retry) => {
        setBusy(body, false);
        body.replaceChildren();

        const row = document.createElement('tr');
        row.className = 'data-state-row';
        const cell = document.createElement('td');
        cell.colSpan = columnCount;
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger d-flex flex-wrap justify-content-between align-items-center gap-3 mb-0 app-data-state app-data-state-error';
        alert.setAttribute('role', 'alert');
        const text = document.createElement('span');
        text.textContent = message;
        alert.appendChild(text);
        const retryButton = createRetryButton(retry);
        if (retryButton) alert.appendChild(retryButton);
        cell.appendChild(alert);
        row.appendChild(cell);
        body.appendChild(row);
    };

    const showPanelLoading = (container, message) => {
        setBusy(container, true);
        container.replaceChildren();

        const status = document.createElement('div');
        status.className = 'd-flex align-items-center gap-2 text-body-secondary mb-3 app-data-state app-data-state-loading';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        const spinner = document.createElement('span');
        spinner.className = 'spinner-border spinner-border-sm';
        spinner.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = message;
        status.append(spinner, text);

        const skeleton = document.createElement('div');
        skeleton.className = 'placeholder-glow d-grid gap-2 app-data-state-skeleton';
        for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
            const line = document.createElement('span');
            line.className = `placeholder bg-secondary rounded app-data-state-skeleton-line col-${rowIndex === 1 ? 7 : 10}`;
            line.setAttribute('aria-hidden', 'true');
            skeleton.appendChild(line);
        }
        container.append(status, skeleton);
    };

    const showPanelError = (container, message, retry, alertClass = 'alert-danger') => {
        setBusy(container, false);
        container.replaceChildren();

        const alert = document.createElement('div');
        alert.className = `alert ${alertClass} d-flex flex-wrap justify-content-between align-items-center gap-3 mb-0 app-data-state app-data-state-error`;
        alert.setAttribute('role', 'alert');
        const text = document.createElement('span');
        text.textContent = message;
        alert.appendChild(text);
        const retryButton = createRetryButton(retry);
        if (retryButton) alert.appendChild(retryButton);
        container.appendChild(alert);
    };

    const showMessageError = (container, message, retry) => {
        setBusy(container, false);
        container.className = 'alert alert-danger d-flex flex-wrap justify-content-between align-items-center gap-3 app-data-state app-data-state-error';
        container.replaceChildren();
        const text = document.createElement('span');
        text.textContent = message;
        container.appendChild(text);
        const retryButton = createRetryButton(retry);
        if (retryButton) container.appendChild(retryButton);
    };

    const showPanelEmpty = (container, message) => {
        setBusy(container, false);
        container.replaceChildren();

        const status = document.createElement('div');
        status.className = 'app-data-state app-data-state-empty';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.textContent = message;
        container.appendChild(status);
    };

    const showTableEmpty = (body, columnCount, message) => {
        setBusy(body, false);
        body.replaceChildren();

        const row = document.createElement('tr');
        row.className = 'data-state-row app-data-state-empty-row';
        const cell = document.createElement('td');
        cell.colSpan = columnCount;
        const status = document.createElement('div');
        status.className = 'app-data-state app-data-state-empty';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.textContent = message;
        cell.appendChild(status);
        row.appendChild(cell);
        body.appendChild(row);
    };

    window.graficonDataState = Object.freeze({
        setBusy,
        showMessageError,
        showPanelEmpty,
        showPanelError,
        showPanelLoading,
        showTableEmpty,
        showTableError,
        showTableLoading,
    });
})();
