/**
 * The History tab of an open record: who did what to it, from the activity log.
 *
 * Opt-in per table: "history": true in the table schema (the record's table is the schema's
 * "entity"), or "history": "orders" when the entity has another name. Shown only to people who
 * may read the activity log: the page then has <meta name="iq-history">, and the server checks
 * again. The entries are HTML from foundation (activities/of/{table}/{uid}), read each time the
 * tab is opened, 20 at a time.
 */

/** Where the record's entries are, or null: no History tab. */
function recordHistoryUrl(schema, record) {
    const base = document.querySelector('meta[name="iq-history"]')?.content;
    const table = schema?.history === true ? schema?.entity : schema?.history;
    const uid = record?.uid || record?.id;
    return base && table && uid
        ? `${base.replace(/\/+$/, '')}/${encodeURIComponent(table)}/${encodeURIComponent(uid)}`
        : null;
}

/** Adds "Details | History" above the record's content; without a History the panel stays as it is. */
function addRecordHistoryTab(panel, content, schema, record) {
    const url = recordHistoryUrl(schema, record);
    if (!url) {
        return;
    }

    const history = document.createElement('div');
    history.className = 'ui-record-history flex-grow-1 w-100 overflow-auto p-2 d-none';
    history.setAttribute('role', 'tabpanel');

    const tabs = document.createElement('ul');
    tabs.className = 'nav nav-tabs px-2 flex-shrink-0';
    tabs.setAttribute('role', 'tablist');
    const buttons = ['Details', 'History'].map((label) => {
        const item = document.createElement('li');
        item.className = 'nav-item';
        item.setAttribute('role', 'presentation');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nav-link py-1 px-2 small';
        button.textContent = label;
        button.setAttribute('role', 'tab');
        item.appendChild(button);
        tabs.appendChild(item);
        return button;
    });

    const show = (index) => {
        buttons.forEach((button, i) => {
            button.classList.toggle('active', i === index);
            button.setAttribute('aria-selected', String(i === index));
        });
        // The Edit / Delete row belongs to the details.
        content.classList.toggle('d-none', index === 1);
        panel.querySelector('.inbox-detail-actions')?.classList.toggle('d-none', index === 1);
        history.classList.toggle('d-none', index === 0);
        if (index === 1) {
            loadRecordHistory(history, url);
        }
    };
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
    history.addEventListener('click', (event) => {
        const older = event.target.closest?.('[data-history-older]');
        if (older) {
            loadOlderHistory(older);
        }
    });

    content.before(tabs);
    content.after(history);
    show(0);
}

async function fetchHistoryHtml(url) {
    const response = await fetch(url, { credentials: 'same-origin', headers: { 'Accept': 'text/html', 'X-Requested-With': 'XMLHttpRequest' } });
    if (!response.ok || response.redirected) {
        throw new Error(`History: ${response.status}`);
    }
    return response.text();
}

async function loadRecordHistory(history, url) {
    history.innerHTML = typeof renderComponentSkeleton === 'function' ? renderComponentSkeleton() : '';
    try {
        history.innerHTML = await fetchHistoryHtml(url);
    } catch (error) {
        console.warn('The history could not be loaded.', error);
        history.innerHTML = '<p class="small text-danger mb-0">The history could not be shown. Reload the page and try again.</p>';
    }
}

/** The next page takes the place of its "Show older" button. */
async function loadOlderHistory(button) {
    button.disabled = true;
    try {
        button.outerHTML = await fetchHistoryHtml(button.dataset.historyOlder);
    } catch (error) {
        console.warn('Older history could not be loaded.', error);
        button.disabled = false;
        button.textContent = 'Could not load. Try again';
    }
}
