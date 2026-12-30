function executeComponentScripts(container) {
    const scripts = container.querySelectorAll(TABLE_SELECTOR_SCRIPTS);
    scripts.forEach(oldScript => {
        const newScript = document.createElement('script');
        Array.from(oldScript.attributes).forEach(attr => {
            newScript.setAttribute(attr.name, attr.value);
        });
        newScript.textContent = oldScript.textContent;
        oldScript.parentNode.replaceChild(newScript, oldScript);
    });
}

function setupResizer(resizer, leftPanel, rightPanel, container) {
    let isResizing = false;
    let startX = 0;
    let startWidth = 0;

    const setResizerState = (isActive) => {
        resizer.classList.toggle(TABLE_CLASS_BG_INFO, isActive);
        resizer.classList.toggle(TABLE_CLASS_BORDER_INFO, isActive);
        resizer.classList.toggle(TABLE_CLASS_BG_LIGHT, !isActive);
        resizer.classList.toggle(TABLE_CLASS_BORDER_LIGHT_SUBTLE, !isActive);
    };

    setResizerState(false);

    resizer.addEventListener('mouseenter', () => {
        if (!isResizing) {
            setResizerState(true);
        }
    });

    resizer.addEventListener('mouseleave', () => {
        if (!isResizing) {
            setResizerState(false);
        }
    });
    
    resizer.addEventListener('mousedown', (e) => {
        isResizing = true;
        startX = e.clientX;
        startWidth = leftPanel.offsetWidth;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        setResizerState(true);
        e.preventDefault();
    });
    
    document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;
        
        const delta = e.clientX - startX;
        const newWidth = startWidth + delta;
        const containerWidth = container.offsetWidth;
        const minWidth = MIN_PANEL_WIDTH;
        const maxWidth = containerWidth - MIN_PANEL_WIDTH - 5;
        
        if (newWidth >= minWidth && newWidth <= maxWidth) {
            const percentage = (newWidth / containerWidth) * 100;
            leftPanel.style.width = `${percentage}%`;
        }
    });
    
    document.addEventListener('mouseup', () => {
        if (isResizing) {
            isResizing = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            setResizerState(resizer.matches(':hover'));
        }
    });
}

// ---------------------------
// 🧱 STANDARD TABLE RENDERING
// ---------------------------
function renderLazyDataTable(tableElement, cache, dtConfig, entityName) {
    const { columns = [] } = dtConfig;
    const rootFormSchemaUid = dtConfig["form-schema-uid"] || "";

    // ✅ Add Bootstrap styling classes
    tableElement.classList.add(
        "table",
        "table-striped",
        "table-bordered",
        "table-hover",
    );
    tableElement.innerHTML = `<thead><tr></tr></thead><tbody></tbody>`;
    const theadRow = tableElement.querySelector(TABLE_SELECTOR_THEAD_ROWS);

    // Add checkbox column header
    const checkboxTh = document.createElement("th");
    checkboxTh.className = TABLE_SELECTOR_CHECKBOX_COLUMN.slice(1);
    checkboxTh.innerHTML = `<input type="checkbox" id="${TABLE_ID_SELECT_ALL}" style="cursor: pointer;">`;
    theadRow.appendChild(checkboxTh);

    // Add other columns
    columns.forEach(col => {
        if (col.visible !== false) {
            const th = document.createElement("th");
            th.textContent = col.title || col.data;
            theadRow.appendChild(th);
        }
    });

    // Quick buttons (table schema "row_actions"), in a last column of their own.
    const listSchema = tableElement.__viewManager?.schema;
    const hasRowActions = tableRowActions(listSchema).length > 0;
    if (hasRowActions) {
        theadRow.appendChild(document.createElement("th"));
    }

    const resolvedColumns = [
    {
        data: null,
        orderable: false,  // ✅ Make checkbox column non-sortable
        searchable: false, // ✅ Exclude from search
        className: TABLE_SELECTOR_CHECKBOX_COLUMN.slice(1),
        width: '40px',
        render: (row) => `<input type="checkbox" class="${TABLE_SELECTOR_ROW_CHECKBOX.slice(1)}" data-uid="${row.uid || row.id}" style="cursor: pointer;">`
    },
    ...columns
        .filter(c => c.visible !== false)
        .map(col => ({
            data: null,
            title: col.title,
            // Sortable only when the server can sort it (main column or meta key).
            orderable: col.orderable !== false && resolveSortField(col) !== null,
            render: (row) => renderCell(col, row, rootFormSchemaUid),
        })),
    ...(hasRowActions ? [{
        data: null,
        title: '',
        orderable: false,
        searchable: false,
        className: 'text-nowrap',
        responsivePriority: 1, // on a narrow screen the other columns fold away first
        render: (row) => renderRowActions(listSchema, row),
    }] : []),
];

    // Server field per DataTables column index (0 = checkbox) for sorting.
    tableElement.__sortFields = [
        null,
        ...columns.filter(c => c.visible !== false).map(col => resolveSortField(col)),
    ];

    $(tableElement).DataTable({
        ...dtConfig,
        pageLength: cache.pageSize,
        order: [],
        // Search, sort, page and page size from the URL (?q, sort/dir, page, per_page).
        ...(typeof tableUrlDataTableOptions === 'function' ? tableUrlDataTableOptions(tableElement.__sortFields, tableElement.__defaultPageLength) : {}),
        columns: resolvedColumns,
        columnDefs: [
            {
                targets: 0, // First column (checkbox)
                orderable: false,
                searchable: false,
                width: '40px'
            }
        ],
        ajax: async (dataTablesParams, callback) =>
            handleAjaxFetch(dataTablesParams, callback, cache, entityName, tableElement),
        initComplete: function (...args) {
            if (typeof dtConfig.initComplete === 'function') {
                dtConfig.initComplete.apply(this, args);
            }

            applyTableModeLayout(tableElement);
        },
        drawCallback: function (...args) {
            if (typeof dtConfig.drawCallback === 'function') {
                dtConfig.drawCallback.apply(this, args);
            }

            applyTableModeLayout(tableElement);
        },
    });

    applyTableModeLayout(tableElement);

    // The URL follows search, sort and paging.
    if (typeof bindTableUrlSync === 'function') {
        bindTableUrlSync(tableElement, tableElement.__sortFields, tableElement.__defaultPageLength);
    }

    // Setup checkbox handlers
    setupCheckboxHandlers(tableElement, false);

    // Row click: open the record full width in place of the table (URL
    // /list/{table}/view/{form}/{uid}). Checkboxes and controls keep their own
    // behaviour, and Ctrl/Cmd/Shift-click on the link still opens it in a new tab.
    $(tableElement).off('click.splitOpen').on('click.splitOpen', 'tbody tr', function (event) {
        // Only the list's own rows, never a click inside an open record or form (an edit
        // form's field, a table inside a record): that switched an edit to split view.
        if (!isOwnListRow(this, tableElement, event) || isClickInsideRecord(event)) {
            return;
        }
        if ($(event.target).closest(`${TABLE_SELECTOR_CHECKBOX_COLUMN}, input, button, select, textarea, label, .dropdown`).length) {
            return;
        }
        if (event.target.closest('a') && (event.ctrlKey || event.metaKey || event.shiftKey)) {
            return;
        }

        const data = $(tableElement).DataTable().row(this).data();
        const manager = tableElement.__viewManager;
        if (!data || !manager) {
            return;
        }

        event.preventDefault();
        manager.openRecord(data);
    });

    window.uiDebug?.(`${TABLE_LOG_DATATABLE_READY} ${entityName}`);
}

function renderCell(col, row, rootFormSchemaUid) {
    let val = "";
    if (col.data?.startsWith?.("meta.")) {
        const key = col.data.split(".")[1];
        const metaItem = (row.meta || []).find(m => m.meta_key === key);
        val = metaItem ? metaItem.meta_value : "";
    } else if (col.data?.includes?.(".")) {
        val = col.data.split(".").reduce((acc, key) => acc?.[key], row) ?? "";
    } else {
        val = row[col.data] ?? "";
    }
    // People's own words (a name, a caption): text, never HTML.
    val = escapeDetailHtml(val ?? "");

    if (col.link && row.uid) {
        const formSchemaUid = col["form-schema-uid"] || rootFormSchemaUid;
        return `<a href="${TABLE_ROUTE_EDIT_PREFIX}${formSchemaUid}/${row.uid}" class="datatable-link text-primary" style="text-decoration:none;">${val}</a>`;
    }
    return val;
}

/**
 * Server field a column sorts by: "name" → name, "meta.city" → city (meta
 * key); nested relation paths ("creator.name") can't be sorted server-side.
 */
function resolveSortField(col) {
    const data = typeof col?.data === 'string' ? col.data : '';
    if (!data) return null;
    if (data.startsWith('meta.')) return data.slice(5) || null;
    return data.includes('.') ? null : data;
}

/**
 * Search term + sort from the DataTables request, in the list API's format
 * (?search=term&sort=name,-created_at).
 */
function buildListQuery(params, tableElement) {
    const query = {};
    const search = (params.search?.value || '').trim();
    if (search) query.search = search;

    const sortFields = tableElement?.__sortFields || [];
    const sort = (params.order || [])
        .map(({ column, dir }) => {
            const field = sortFields[column];
            return field ? (dir === 'desc' ? `-${field}` : field) : null;
        })
        .filter(Boolean)
        .join(',');
    if (sort) query.sort = sort;

    return query;
}

// ---------------------------
// 🔁 ENHANCED AJAX FETCH HANDLER
// ---------------------------
async function handleAjaxFetch(params, callback, cache, entityName, tableElement, schema = null) {
    // Table mode doesn't pass the schema; its view manager has it (data_url, record sections).
    schema = schema || tableElement?.__viewManager?.schema || null;
    const start = params.start || 0;
    const length = params.length || cache.pageSize;
    const page = Math.floor(start / length) + 1;

    window.uiDebug?.(`${TABLE_LOG_REQUEST_PAGE} ${page} (offset=${start}, length=${length})`);

    if (cache.pageSize !== length) {
        window.uiDebug?.(`${TABLE_LOG_PAGE_SIZE_CHANGED} ${cache.pageSize} → ${length}`);
        cache.pageSize = length;
    }

    // Cached rows belong to one search/sort; a new one starts a fresh cache.
    const query = buildListQuery(params, tableElement);
    const queryKey = JSON.stringify(query);
    if (cache.queryKey !== queryKey) {
        cache.clear();
        cache.total = 0;
        cache.queryKey = queryKey;
        cache.query = query;
    }

    // Check cache first
    if (cache.hasRange(start, length)) {
        const cachedData = cache.get(start, length);
        window.uiDebug?.(`${TABLE_LOG_SERVING_FROM_CACHE} (${start}-${start + length})`);
        
        callback({
            draw: params.draw,
            recordsTotal: cache.total,
            recordsFiltered: cache.total,
            data: cachedData,
        });

        if (cache.shouldPrefetch(start, length)) {
            prefetchNextBatch(cache, entityName, start, length, schema);
        }
        
        return;
    }

    // Fetch from API
    window.uiDebug?.(TABLE_LOG_CACHE_MISS);
    showTableLoader(tableElement);

    const result = await fetchEntityData(entityName, start, length, query, schema?.data_url || null);

    // The user changed the search/sort while this was loading: drop it
    // (DataTables also ignores the stale draw).
    if (cache.queryKey !== queryKey) {
        return;
    }

    if (result.success && result.data) {
        cache.set(start, result.data, result.total);
        
        callback({
            draw: params.draw,
            recordsTotal: result.total || cache.total,
            recordsFiltered: result.total || cache.total,
            data: result.data,
        });

        if (cache.shouldPrefetch(start, length)) {
            prefetchNextBatch(cache, entityName, start, length, schema);
        }
    } else {
        callback({
            draw: params.draw,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
        });
        showErrorMessage(tableElement, result.message || TABLE_MESSAGE_FAILED_LOAD_DATA);
    }
}

// ---------------------------
// 🔮 PREDICTIVE PREFETCH
// ---------------------------
async function prefetchNextBatch(cache, entityName, currentStart, currentLength, schema = null) {
    const nextOffset = currentStart + currentLength;
    const prefetchKey = `${entityName}-${nextOffset}`;

    if (cache.prefetchPromises.has(prefetchKey)) return;
    if (nextOffset >= cache.total) return;
    if (cache.hasRange(nextOffset, currentLength)) return;

    window.uiDebug?.(`${TABLE_LOG_PREFETCHING} ${nextOffset}`);

    const queryKey = cache.queryKey;
    const prefetchPromise = fetchEntityData(entityName, nextOffset, currentLength, cache.query || {}, schema?.data_url || null)
        .then(result => {
            // Ignore a prefetch for a search/sort that is no longer active.
            if (cache.queryKey === queryKey && result.success && result.data?.length) {
                cache.set(nextOffset, result.data, result.total);
                window.uiDebug?.(`${TABLE_LOG_PREFETCH_COMPLETE} ${result.data.length} rows`);
            }
        })
        .catch(err => console.warn(`${TABLE_MESSAGE_FAILED_LOAD_DATA} (prefetch):`, err))
        .finally(() => cache.prefetchPromises.delete(prefetchKey));

    cache.prefetchPromises.set(prefetchKey, prefetchPromise);
}

// ---------------------------
// 🌀 UI HELPERS
// ---------------------------
/**
 * While a page of rows loads: placeholder rows shaped like the rows that
 * will come (no spinner). Table view: one bar per column; split view's
 * list: a picture and two lines, like a row component.
 */
function showTableLoader(tableElement) {
    const tbody = tableElement.querySelector(TABLE_SELECTOR_TBODY);
    if (!tbody) return;

    const pageLength = typeof $ !== 'undefined' && $.fn.DataTable?.isDataTable(tableElement)
        ? $(tableElement).DataTable().page.len()
        : 10;
    const rowCount = Math.min(Math.max(pageLength, 1), 10);

    if (tableElement.classList.contains(TABLE_SELECTOR_INBOX_LIST.slice(1))) {
        const row = `
            <tr class="${TABLE_CLASS_BORDER_BOTTOM} ${TABLE_CLASS_BORDER_LIGHT_SUBTLE}" aria-hidden="true">
                <td class="${TABLE_SELECTOR_CHECKBOX_COLUMN.slice(1)}"><span class="placeholder rounded d-inline-block" style="width: 1rem; height: 1rem;"></span></td>
                <td>
                    <div class="${TABLE_CLASS_D_FLEX} ${TABLE_CLASS_ALIGN_ITEMS_CENTER} ${TABLE_CLASS_GAP_2} placeholder-glow py-1">
                        <span class="placeholder rounded-circle flex-shrink-0" style="width: 2.25rem; height: 2.25rem;"></span>
                        <div class="flex-grow-1">
                            <span class="placeholder col-7 rounded d-block mb-1"></span>
                            <span class="placeholder col-5 rounded d-block" style="height: 0.6rem;"></span>
                        </div>
                    </div>
                </td>
            </tr>`;
        tbody.innerHTML = row.repeat(rowCount);
        return;
    }

    const columnCount = Math.max(tableElement.querySelectorAll('thead th').length, 1);
    const cells = Array.from({ length: columnCount }, (_, index) => index === 0
        ? `<td class="${TABLE_SELECTOR_CHECKBOX_COLUMN.slice(1)}"><span class="placeholder rounded d-inline-block" style="width: 1rem; height: 1rem;"></span></td>`
        : `<td><span class="placeholder rounded d-block" style="width: ${50 + ((index * 17) % 40)}%;"></span></td>`
    ).join('');
    tbody.innerHTML = `<tr class="placeholder-glow" aria-hidden="true">${cells}</tr>`.repeat(rowCount);
}

function showAuthWarning() {
    document.querySelectorAll(TABLE_SELECTOR_LAB_TABLE).forEach(t => {
        removeTableSkeleton(t);
        t.innerHTML = `
        <tr>
            <td colspan="10" class="${TABLE_CLASS_TEXT_CENTER} py-4">
                <div class="${TABLE_CLASS_ALERT} ${TABLE_CLASS_ALERT_WARNING}">
                    <h5>${TABLE_MESSAGE_AUTH_REQUIRED}</h5>
                    <p>${TABLE_MESSAGE_LOGIN_REQUIRED}</p>
                    <a href="${TABLE_ROUTE_LOGIN}" class="${TABLE_CLASS_BTN} ${TABLE_CLASS_BTN_PRIMARY}">Login</a>
                </div>
            </td>
        </tr>`;
    });
}

function showErrorMessage(table, msg) {
    removeTableSkeleton(table);
    table.innerHTML = `<tr><td colspan="10" class="${TABLE_CLASS_TEXT_CENTER} py-4 ${TABLE_CLASS_TEXT_MUTED}">${msg}</td></tr>`;
}

// ---------------------------
// ✅ CHECKBOX HANDLERS
// ---------------------------
function setupCheckboxHandlers(tableElement, isInboxView = false) {
    const selectAllId = isInboxView ? TABLE_ID_SELECT_ALL_INBOX : TABLE_ID_SELECT_ALL;
    const selectAllCheckbox = document.getElementById(selectAllId);
    
    if (!selectAllCheckbox) return;
    
    // Select/Deselect all
    selectAllCheckbox.addEventListener('change', function() {
        const checkboxes = tableElement.querySelectorAll(TABLE_SELECTOR_ROW_CHECKBOX);
        checkboxes.forEach(cb => {
            cb.checked = this.checked;
        });
        updateSelectionCount(tableElement);
    });
    
    // Handle individual checkbox changes
    $(tableElement).on('change', TABLE_SELECTOR_ROW_CHECKBOX, function() {
        const allCheckboxes = tableElement.querySelectorAll(TABLE_SELECTOR_ROW_CHECKBOX);
        const checkedCount = tableElement.querySelectorAll(`${TABLE_SELECTOR_ROW_CHECKBOX}:checked`).length;
        
        selectAllCheckbox.checked = checkedCount === allCheckboxes.length;
        selectAllCheckbox.indeterminate = checkedCount > 0 && checkedCount < allCheckboxes.length;
        
        updateSelectionCount(tableElement);
    });
    
    // Also listen for clicks on the checkbox itself (for when it's clicked directly)
    $(tableElement).on('click', TABLE_SELECTOR_ROW_CHECKBOX, function(e) {
        // Small delay to allow the checkbox state to update
        setTimeout(() => {
            updateSelectionCount(tableElement);
        }, 10);
    });
}

function updateSelectionCount(tableElement) {
    const checkedBoxes = tableElement.querySelectorAll(`${TABLE_SELECTOR_ROW_CHECKBOX}:checked`);
    window.uiDebug?.(`${TABLE_LOG_SELECTED_ROWS} ${checkedBoxes.length}`);
    
    // Get selected UIDs
    const selectedUids = Array.from(checkedBoxes).map(cb => cb.dataset.uid);
    window.uiDebug?.(TABLE_MESSAGE_SELECTED_UIDS, selectedUids);
    
    // Dispatch event on document for bulk actions to catch
    const event = new CustomEvent(TABLE_EVENT_ROW_SELECTION_CHANGED, {
        detail: { 
            count: checkedBoxes.length, 
            uids: selectedUids,
            tableId: tableElement.id || tableElement.className
        },
        bubbles: true,
        cancelable: true
    });
    
    // Dispatch on both the table element AND document for better coverage
    tableElement.dispatchEvent(event);
    document.dispatchEvent(event);
}

function getSelectedRows(tableElement) {
    const checkedBoxes = tableElement.querySelectorAll(`${TABLE_SELECTOR_ROW_CHECKBOX}:checked`);
    return Array.from(checkedBoxes).map(cb => cb.dataset.uid);
}



/**
 * A click on a row of this list's own body: not on a row of a table nested inside a
 * cell or a record (its click bubbles up to the outer row too).
 */
function isOwnListRow(row, tableElement, event = null) {
    if (!row || !tableElement || row.closest('table') !== tableElement) {
        return false;
    }
    const clickedRow = event?.target?.closest?.('tr');
    return !clickedRow || clickedRow === row;
}

/** A click inside an open record or a form (fields, sections, panels) is not a row click. */
function isClickInsideRecord(event) {
    const target = event?.target;
    return Boolean(target?.closest?.('form, .inbox-detail-content, .ui-record-section, [contenteditable="true"]'));
}
