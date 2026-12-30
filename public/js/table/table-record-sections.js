/**
 * Record sections: a table schema can show a record as several parts, one under
 * another, in the split panel and the full-width record view:
 *
 *   "record": [
 *     {"form": "application-form", "mode": "view"},
 *     {"component": "community.application.proofs"},
 *     {"form": "decision-form", "mode": "edit", "when": {"status": ["applied", "on_hold"]}},
 *   ]
 *
 * - form: a form schema (slug or uid) in "view" or "edit" mode; its {uid} is the record's.
 * - component: a registered record component (hydrated with the record). A form section whose form
 *   has one for its view mode ("modes.view.component") shows it too, with the form's Edit button.
 * - html: a URL ("{uid}" replaced) whose HTML the module renders for the record,
 *   for parts that are lists (files, history) rather than a form or a card.
 * - when: shown only when the record's field has one of the values.
 *
 * The record comes from the table's data_url ("{data_url}/{uid}") when it has one,
 * else the list row. After a form in a section saves, the record reloads in place
 * and the table refreshes.
 *
 * A section that changes the record itself (e.g. an html part with its own buttons)
 * dispatches a bubbling "ui:record-changed" event: the record is fetched again and
 * the form sections not being edited are drawn again from it (the section itself
 * stays as it is), and the table refreshes.
 */

/** Table schema's data_url record address: "{data_url}/{uid}" (query string kept last). */
function tableRecordDataUrl(schema, uid) {
    const base = String(schema?.data_url || '');
    if (!base || !uid) {
        return null;
    }
    const [path, query] = base.split('?');
    return `${path.replace(/\/+$/, '')}/${encodeURIComponent(uid)}${query ? `?${query}` : ''}`;
}

/**
 * The page's own query parameters that aren't the table's (e.g. ?status=on_hold
 * from a navigation tab), forwarded to a data_url so the module can filter by them.
 */
function tablePageFilters() {
    const owned = ['q', 'sort', 'dir', 'page', 'per_page', 'mode'];
    const filters = {};
    new URLSearchParams(window.location.search).forEach((value, key) => {
        if (!owned.includes(key)) {
            filters[key] = value;
        }
    });
    return filters;
}

function recordSectionVisible(section, record) {
    const when = section?.when;
    if (!when || typeof when !== 'object') {
        return true;
    }
    return Object.entries(when).every(([field, allowed]) => {
        const values = Array.isArray(allowed) ? allowed.map(String) : [String(allowed)];
        return values.includes(String(record?.[field] ?? ''));
    });
}

// The records that came from the table's data_url, not only from the list's row.
const tableFetchedRecords = new WeakSet();

async function loadSectionRecord(schema, row) {
    const url = tableRecordDataUrl(schema, row?.uid);
    if (!url || typeof fetchSessionJsonData !== 'function') {
        return row || {};
    }
    const record = await fetchSessionJsonData(url);
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
        tableFetchedRecords.delete(row);
        return row || {};
    }
    const whole = { ...row, ...record };
    tableFetchedRecords.add(whole);
    return whole;
}

/**
 * Render the record's sections into the detail panel's content container.
 * @returns {Promise<boolean>} false when the schema has no sections
 */
async function renderRecordSections(contentContainer, schema, row, options = {}) {
    const sections = Array.isArray(schema?.record) ? schema.record : [];
    if (!sections.length) {
        return false;
    }

    if (typeof renderComponentSkeleton === 'function') {
        contentContainer.innerHTML = renderComponentSkeleton(schema);
    }

    // The forms' schemas are read meanwhile, not one after the other once the record is there.
    if (typeof getFormSchema === 'function') {
        sections.filter((section) => section.form).forEach((section) => Promise.resolve(getFormSchema(section.form)).catch(() => {}));
    }
    const record = await loadSectionRecord(schema, row);
    const visible = sections.filter((section) => recordSectionVisible(section, record));
    contentContainer.innerHTML = '';

    const formParts = [];
    const reloadAll = () => {
        renderRecordSections(contentContainer, schema, record, options);
        refreshSectionTable(contentContainer);
    };
    for (const section of visible) {
        const wrapper = document.createElement('section');
        wrapper.className = 'ui-record-section mb-3 pb-3 border-bottom';
        const heading = section.title ? document.createElement('h6') : null;
        if (heading) {
            heading.className = 'fs-6 mb-2 placeholder-glow';
            // Nothing to read while its part loads.
            heading.innerHTML = '<span class="placeholder rounded col-3"></span>';
            wrapper.appendChild(heading);
        }
        const body = document.createElement('div');
        wrapper.appendChild(body);
        contentContainer.appendChild(wrapper);

        // One section failing doesn't hide the others (the panel would fall back to
        // the raw "Record Information" list); the console names the section.
        try {
            if (section.html) {
                await renderSectionHtml(body, section, record);
            } else if (section.component) {
                await renderSectionComponent(body, section, record, schema);
            } else if (section.form) {
                formParts.push({ body, section });
                await renderSectionForm(body, section, record, reloadAll, schema);
            }
        } catch (error) {
            console.error('Record section failed.', section, error);
            body.innerHTML = '<p class="small text-danger mb-0">This part could not be shown. Reload the page; if it stays, tell the administrator.</p>';
        }
        if (heading) {
            heading.className = 'fs-6 mb-2';
            heading.textContent = section.title;
        }
    }

    contentContainer.lastElementChild?.classList.remove('border-bottom', 'pb-3', 'mb-3');
    watchRecordChanges(contentContainer, async () => {
        const fresh = await loadSectionRecord(schema, record);
        for (const { body, section } of formParts) {
            const form = body.querySelector(TABLE_SELECTOR_DETAIL_FORM);
            // A form being edited keeps what was typed.
            if (!document.body.contains(body) || form?.dataset.formMode === 'edit') {
                continue;
            }
            await renderSectionForm(body, section, fresh, reloadAll, schema);
        }
        refreshSectionTable(contentContainer);
    });
    if (typeof initializeDetailViewScripts === 'function') {
        initializeDetailViewScripts(contentContainer);
    }

    return true;
}

/** "ui:record-changed" from inside the panel: redraw its forms (a short pause, so clicks in a row fetch once). */
function watchRecordChanges(contentContainer, redraw) {
    contentContainer.__recordRedraw = redraw;
    if (contentContainer.__recordWatched) {
        return;
    }
    contentContainer.__recordWatched = true;
    let timer = null;
    contentContainer.addEventListener('ui:record-changed', () => {
        clearTimeout(timer);
        timer = setTimeout(() => contentContainer.__recordRedraw?.(), 700);
    });
}

async function renderSectionHtml(body, section, record) {
    body.innerHTML = typeof renderComponentSkeleton === 'function' ? renderComponentSkeleton() : '';
    try {
        const url = String(section.html).replace('{uid}', encodeURIComponent(record.uid || ''));
        const response = await fetch(url, { credentials: 'same-origin', headers: { 'Accept': 'text/html', 'X-Requested-With': 'XMLHttpRequest' } });
        body.innerHTML = response.ok ? await response.text() : '';
    } catch (error) {
        console.warn('Record section could not be loaded.', section.html, error);
        body.innerHTML = '';
    }
}

async function renderSectionComponent(body, section, record, schema = null) {
    if (typeof fetchComponentTemplate !== 'function') {
        return;
    }
    body.innerHTML = typeof renderComponentSkeleton === 'function' ? renderComponentSkeleton(schema) : '';
    const template = await fetchComponentTemplate(section.component, null);
    body.innerHTML = template?.success && template.html
        ? hydrateComponentTemplate(template.html, template.bindings || {}, record)
        : '';
}

/** The section the record's own placeholder was made from (Support\ComponentSkeleton::ofRecord). */
function isSkeletonSection(schema, section) {
    return !!schema?.__recordSkeleton
        && section === (schema.record || []).find((item) => item.component || (item.form && (item.mode || 'view') === 'view'));
}

async function renderSectionForm(body, section, record, onSaved, schema = null) {
    if (typeof fetchHtmlComponent !== 'function' || typeof setupForm !== 'function') {
        return;
    }
    const ownSkeleton = isSkeletonSection(schema, section) && typeof renderComponentSkeleton === 'function' ? renderComponentSkeleton(schema) : '';
    const first = !body.innerHTML;
    if (ownSkeleton && first) {
        body.innerHTML = ownSkeleton;
    }
    const result = await fetchHtmlComponent(section.form, record.uid);
    if (!result?.success || !result.html) {
        // Drawn again after a change: what is there stays. Else renderRecordSections() says so.
        if (!first) {
            return;
        }
        throw new Error(result?.message || 'The form could not be loaded.');
    }
    body.innerHTML = result.html;

    const form = body.querySelector(TABLE_SELECTOR_DETAIL_FORM);
    if (!form) {
        return;
    }
    form.dataset.entityUid = record.uid || '';
    form.dataset.formData = JSON.stringify(record);
    form.__entityDataCache = record;
    // The record's own shape until it is there, not the form's general one from the server.
    const formSkeleton = ownSkeleton ? form.querySelector('.form-skeleton') : null;
    if (formSkeleton) {
        formSkeleton.className = 'form-skeleton';
        formSkeleton.dataset.shaped = '1';
        formSkeleton.innerHTML = ownSkeleton;
    }
    form.__recordSkeleton = ownSkeleton ? schema.__recordSkeleton : null;
    form.dataset.recordSource = 'record-section';
    form.dataset.recordUrl = (tableFetchedRecords.has(record) && tableRecordDataUrl(schema, record.uid)) || '';
    form.dataset.formMode = section.mode === 'edit' ? 'edit' : 'view';
    await setupForm(form);

    // Saved: show the record again (e.g. the new status) instead of leaving the page.
    const listener = (event) => {
        if (event.detail?.formId !== form.id || !document.body.contains(form)) {
            return;
        }
        window.removeEventListener('lab-form:submitted', listener);
        onSaved();
    };
    window.addEventListener('lab-form:submitted', listener);
}

function refreshSectionTable(contentContainer) {
    const container = contentContainer.closest(TABLE_SELECTOR_INBOX_VIEW_CONTAINER);
    const listTable = container?.__listTable;
    const sourceTable = listTable?.__sourceTable;
    if (sourceTable && typeof window.clearLabTableCache === 'function') {
        window.clearLabTableCache(sourceTable);
    }
    // Same reload as after a delete (the list keeps its page).
    if (listTable && window.$?.fn?.DataTable?.isDataTable(listTable)) {
        window.$(listTable).DataTable().ajax.reload(null, false);
    }
}
