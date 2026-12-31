/**
 * Quick buttons in a list's rows (table schema "row_actions", opt-in): one press saves, the
 * record isn't opened.
 *
 *   "row_actions": [
 *     { "label": "Show", "icon": "fas fa-eye", "class": "btn-outline-success", "method": "PUT",
 *       "url": "/events/manage/screen/posts/{uid}", "data": {"wall_status": "shown"},
 *       "when": {"wall_status": ["waiting", "hidden"]} }
 *   ]
 *
 * "when": only for rows whose field has one of the values. The endpoint answers with the row's new
 * values in "data"; the row changes where it is, and the message shows in the snackbar. Then the
 * table dispatches "lab-table:row-action" (detail: action, before, after), for a number on the page.
 */

function tableRowActions(schema) {
    return Array.isArray(schema?.row_actions) ? schema.row_actions : [];
}

/** The row's buttons; empty when it has none. */
function renderRowActions(schema, row) {
    return tableRowActions(schema).map((action, index) => {
        if (!row?.uid || !recordSectionVisible(action, row)) {
            return '';
        }
        const icon = action.icon ? `<i class="${escapeDetailHtml(action.icon)}" aria-hidden="true"></i> ` : '';

        return `<button type="button" class="btn btn-sm ${escapeDetailHtml(action.class || 'btn-outline-secondary')}" data-row-action="${index}">${icon}${escapeDetailHtml(action.label || '')}</button>`;
    }).filter(Boolean).join(' ');
}

async function runRowAction(button) {
    const list = button.closest('table');
    const schema = (list?.__sourceTable || list)?.__viewManager?.schema;
    const action = tableRowActions(schema)[Number(button.dataset.rowAction)];
    const line = button.closest('tr');
    if (!action || !line) {
        return;
    }
    const table = $(list).DataTable();
    const before = table.row(line).data();
    const buttons = [...line.querySelectorAll('[data-row-action]')];
    buttons.forEach((each) => { each.disabled = true; });

    let result = null;
    try {
        const send = apiClient[String(action.method || 'POST').toLowerCase()];
        result = await send.call(apiClient, action.url.replace('{uid}', encodeURIComponent(before.uid)), action.data || {});
    } catch (error) {
        console.error('Row action failed.', error);
    }
    if (!result?.success) {
        buttons.forEach((each) => { each.disabled = false; });
        window.showSnackbar?.(resolveDynamicFormMessage(result, 'That did not work. Please try again.'), 'error');

        return;
    }

    const answer = result.data && typeof result.data === 'object' && !Array.isArray(result.data) ? result.data : {};
    const after = { ...before, ...answer };
    entityCaches.get(schema.entity)?.updateRowByUid(before.uid, after);
    // By its uid: when the answer comes late, its place can be another record's, or gone.
    const record = table.row((index, data) => data?.uid === before.uid);
    const row = record.any() ? record.node() : null;
    if (record.any()) {
        record.data(after);
    }
    window.showSnackbar?.(resolveDynamicFormMessage(result, 'Saved.'), 'success');

    // The same record open beside the list shows the new values too, unless it is being edited.
    const panel = list.closest(TABLE_SELECTOR_INBOX_VIEW_CONTAINER)?.__rightPanel;
    if (panel && row?.classList.contains(TABLE_CLASS_BG_PRIMARY_SUBTLE) && !shouldWarnBeforeReplacingDetail(panel)) {
        loadDetailComponent(panel, schema, after);
        setInboxRowSelection(row);
    }
    list.dispatchEvent(new CustomEvent('lab-table:row-action', { bubbles: true, detail: { action, before, after } }));
}

// Before the row's own click, which opens the record.
document.addEventListener('click', (event) => {
    const button = event.target?.closest?.('[data-row-action]');
    if (button) {
        event.preventDefault();
        event.stopPropagation();
        runRowAction(button);
    }
}, true);
