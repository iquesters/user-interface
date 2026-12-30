
const DEFAULT_MODAL_OPTIONS = {}

// Only on pages that have the shared modal (the sign-in and legal pages don't): Bootstrap throws
// "Cannot read properties of undefined (reading 'backdrop')" for a modal that isn't there.
const labModal = document.getElementById('labModal') ? new bootstrap.Modal('#labModal', {...DEFAULT_MODAL_OPTIONS}) : null
const labModalHeader = document.getElementById('labModalHeader')
const labModalBody = document.getElementById('labModalBody')
const labModalFooter = document.getElementById('labModalFooter')
const labModalFooterActions = document.getElementById('labModalFooterActions')

const labModalCancelBtn = document.getElementById('labModalCancelBtn')
let activeSchemaFormModalState = null

const labModalEl = document.getElementById('labModal')
labModalEl?.addEventListener('hidden.bs.modal', event => {
    // do something...
    activeSchemaFormModalState = null
    resetModalState()
})

const modalDismissBtnEl = '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>'

function resetModalState() {
    if (!labModalEl) return // a page without the shared modal
    labModalHeader.innerHTML = ""
    labModalHeader.style.display = "none"
    labModalBody.innerHTML = "..."
    labModalFooter.style.display = "none"
    labModalCancelBtn.innerHTML = "Cancel"
    labModalFooterActions.innerHTML = ""
}

function processModalActions(actions) {
    actions?.forEach(action => {
        let actionBtnEl = document.createElement('button')
        actionBtnEl.classList.add('btn')

        if (action?.className) {
            actionBtnEl.className = action.className
        } else {
            actionBtnEl.classList.add('btn-dark')
        }

        actionBtnEl.id = action?.id || `modal-action-btn-${new Date().getTime()}`
        actionBtnEl.type = action?.type || 'button'
        actionBtnEl.innerHTML = action?.label || 'unknown'

        if (action?.form) {
            actionBtnEl.setAttribute('form', action.form)
        }

        if (action?.dismiss) {
            actionBtnEl.setAttribute('data-bs-dismiss', 'modal')
        }

        actionBtnEl.onclick = event => {
            if (typeof action?.action === 'function') {
                action.action(event)
            }
        }

        labModalFooterActions.append(actionBtnEl)
    });
}

function renderBasicModal(modalContent) {
    if (labModal) {
        let { header = { enabled: false }, body = { enabled: false }, footer = { enabled: false } } = modalContent
        if (header?.enabled) {
            labModalHeader.innerHTML = header?.content
            labModalHeader.style.display = "flex"
        }
        if (body?.enabled) {
            // labModalBody.innerHTML = body?.content
            labModalBody.innerHTML = "";
            if (body.content instanceof Node) {
                body.content.classList.remove("d-none");
                labModalBody.appendChild(body.content);  // MOVE DOM node
            } else {
                labModalBody.innerHTML = body.content;   // fallback for HTML string
            }
        }
        if (footer?.enabled) {
            labModalFooter.style.display = "flex"
            if (footer?.allowCancel) {
                labModalCancelBtn.style.display = "block"
            }
            processModalActions(footer?.actions)
        }
    }
    labModal?.show()
}

function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
        || document.querySelector('input[name="_token"]')?.value
        || ''
}

function buildSchemaModalForm(formId, values = {}) {
    const form = document.createElement('form')
    form.id = formId
    form.method = 'POST'
    form.classList.add('lab-form')
    form.dataset.renderMode = 'modal'

    Object.entries(values || {}).forEach(([key, value]) => {
        form.dataset[`prefill${key
            .split('_')
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('')}`] = value ?? ''
    })

    const csrfToken = getCsrfToken()
    if (csrfToken) {
        const csrfInput = document.createElement('input')
        csrfInput.type = 'hidden'
        csrfInput.name = '_token'
        csrfInput.value = csrfToken
        csrfInput.setAttribute('autocomplete', 'off')
        form.appendChild(csrfInput)
    }

    return form
}

function populateSchemaModalFormValues(form, values = {}) {
    Object.entries(values || {}).forEach(([key, value]) => {
        const field = form.querySelector(`[name="${key}"]`)
        if (field) {
            field.value = value ?? ''
        }
    })
}

async function showSchemaFormModal(config = {}) {
    const {
        formId,
        values = {},
        title = 'Loading form...',
        submitLabel = 'Submit',
        closeOnSuccess = true,
        preferSchemaTitle = false,
        // 'create' | 'edit' | ... : which of the schema's modes to render (default: edit).
        formMode = null,
        // The {uid} of the form's addresses, for a form that belongs to a record.
        entityUid = null,
    } = config

    if (!formId) {
        console.error('showSchemaFormModal: formId is required.')
        return
    }

    if (typeof setupForm !== 'function') {
        console.error('showSchemaFormModal: setupForm is not available.')
        return
    }

    const form = buildSchemaModalForm(formId, values)
    if (formMode) {
        form.dataset.formMode = formMode
    }
    if (entityUid) {
        form.dataset.entityUid = entityUid
    }
    const host = document.createElement('div')
    host.appendChild(form)

    // Skeleton while the schema loads: shaped like this form when its schema
    // is known (cached), generic otherwise; setupForm() removes it.
    if (typeof buildFormSkeletonElement === 'function') {
        const cached = typeof getCachedFormSchema === 'function' ? getCachedFormSchema(formId) : null
        form.appendChild(buildFormSkeletonElement(cached, formMode || 'edit'))
    }

    activeSchemaFormModalState = {
        formId,
        closeOnSuccess,
    }

    renderBasicModal({
        header: {
            enabled: true,
            content: `
                <h5 class="modal-title">${title}</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            `,
        },
        body: {
            enabled: true,
            content: host,
        },
        footer: {
            enabled: true,
            allowCancel: true,
            actions: [
                {
                    id: `${formId}-submit-btn`,
                    label: submitLabel,
                    type: 'submit',
                    form: formId,
                    className: 'btn btn-primary',
                },
            ],
        },
    })

    // The footer button submits THIS form. Its form="{slug}" attribute would pick
    // the first element with that id, which can be the same form shown read-only
    // in the record panel behind the modal (e.g. "New organisation" while an
    // organisation is open): then nothing was sent.
    const submitButton = document.getElementById(`${formId}-submit-btn`)
    if (submitButton) {
        // The form engine shows "Submitting…" on it and keeps it disabled meanwhile.
        form.__submitButton = submitButton
        submitButton.removeAttribute('form')
        submitButton.type = 'button'
        submitButton.addEventListener('click', (event) => {
            event.preventDefault()
            if (typeof form.requestSubmit === 'function') {
                form.requestSubmit()
            } else {
                form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
            }
        })
    }

    await new Promise(resolve => requestAnimationFrame(resolve))

    // Swap the generic skeleton for one shaped like this form once its schema arrives.
    if (typeof getFormSchema === 'function' && typeof buildFormSkeletonElement === 'function') {
        const schema = await getFormSchema(formId)
        const skeleton = form.querySelector('.form-skeleton')
        if (schema && skeleton) {
            skeleton.replaceWith(buildFormSkeletonElement(schema, formMode || 'edit'))
        }
    }

    const formMeta = await setupForm(form)
    populateSchemaModalFormValues(form, values)

    const schemaTitle = formMeta?.header?.text || formMeta?.heading || ''
    const modalTitle = preferSchemaTitle && schemaTitle ? schemaTitle : title
    labModalHeader.innerHTML = `
        <h5 class="modal-title">${modalTitle}</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
    `
    labModalHeader.style.display = 'flex'

    return {
        form,
        formMeta,
    }
}

function showModal(modalContent = {}) {
    if (modalContent?.formId) {
        return showSchemaFormModal(modalContent)
    }

    return renderBasicModal(modalContent)
}

function handleSchemaFormSubmitted(event) {
    const { formId } = event.detail || {}

    if (!activeSchemaFormModalState || formId !== activeSchemaFormModalState.formId) {
        return
    }

    // No toast here: the form shows its own success message (notifyDynamicFormOutcome).
    if (activeSchemaFormModalState.closeOnSuccess) {
        bootstrap.Modal.getInstance(document.getElementById('labModal'))?.hide()
    }
}

// A failed submit needs nothing here: the form already shows the errors, under
// each field, or as one toast for errors not tied to a field.

// Only the lab-form:* events: form.js also fires the old shoz-form:* names for
// older listeners, and handling both showed every message twice.
window.addEventListener('lab-form:submitted', handleSchemaFormSubmitted)

resetModalState()
