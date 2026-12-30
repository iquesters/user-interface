/**
 * A form in steps: schema "layout": "steps".
 *
 * Each section of the form ({"type": "section"}) is a step; sections with the
 * same "step" key share one step (its name: "stepLabel", else the first
 * section's label). A section with "review": true shows a summary of the steps
 * before it, each with an Edit link (e.g. "Review and publish").
 *
 *   {"layout": "steps", "fields": [
 *     {"id": "basics", "type": "section", "label": "Event", "step": "basics", "stepLabel": "Basics"},
 *     {"id": "when",   "type": "section", "label": "When and where", "step": "basics"},
 *     {"id": "review", "type": "section", "label": "Review and publish", "review": true}, …]}
 *
 * The steps show as a numbered row above the form. With "stepsNav": "side"
 * they run down the left instead: a line joining one node per step, which
 * stays in view while the form scrolls (where the form is narrow, e.g. on a
 * phone, they go back to the row above it). A section with "optional": true
 * says "Optional" under its step's name, so people see what they can leave.
 *
 *   {"layout": "steps", "stepsNav": "side", "fields": [
 *     {"id": "seating", "type": "section", "label": "Seating", "optional": true}, …]}
 *
 * - Next checks only the fields of the step shown; Save is on the last step
 *   (with "stepsNav": "side", editing a record: on every step).
 *   An error anywhere (browser checks on Save, or the server's answer) opens
 *   the step that holds it, and marks its step in red.
 * - A step whose sections are all hidden (a section's showWhen) is skipped.
 * - Click a step to go to it. A step further on opens when nothing is
 *   missing in the steps before it (else the first of them opens, showing
 *   what is missing), so optional steps can be passed by.
 * - Creating: steps open one after another. Editing a record: every step is
 *   open (click any), as nothing is missing.
 * - The step shown is kept in the address (?step=tickets), so a reload stays there.
 * - Creating: what was typed is kept on this browser until it is saved
 *   ("Continue where you left off"), so leaving the page loses nothing.
 *   Files, passwords and repeater rows are not kept. Each person's is their own
 *   (data-viewer) and the page's own (its address), so someone else signing in on
 *   the same computer doesn't see it; signed out, nothing is kept. What the page
 *   filled in itself (formData) is never replaced by a draft.
 * - The Review step never shows a password.
 * - View mode is not in steps: a record reads as one page.
 */

const FORM_STEPS_DRAFT_PREFIX = 'iq-form-draft:';

function isStepsLayout(formMeta) {
    return formMeta?.layout === 'steps';
}

function setupFormSteps(formElement, formMeta) {
    if (!isStepsLayout(formMeta) || formElement.__steps) {
        return null;
    }
    if (typeof isFormReadOnly === 'function' && isFormReadOnly(formMeta)) {
        return null;
    }

    const steps = buildFormSteps(formElement, formMeta);
    if (steps.length < 2) {
        return null;
    }

    const editing = Boolean(formElement.dataset.entityUid) && formElement.dataset.formMode !== 'create';
    const state = {
        formElement,
        formMeta,
        steps,
        editing,
        // "stepsNav": "side": the steps down the left (where the form is wide enough).
        side: formMeta.stepsNav === 'side',
        current: 0,
        reached: editing ? steps.length - 1 : 0,
    };

    state.nav = renderFormStepsNav(state);
    state.buttons = renderFormStepsButtons(state);
    formElement.classList.add('lab-form-in-steps');
    if (state.side) {
        bindFormStepsSideLayout(state);
    }

    // A choice that shows or hides a step (a section's showWhen): the steps follow at once;
    // a step marked as missing something loses its mark once it's filled in.
    // After form.js has shown or hidden fields (its listeners run first): the nav and the
    // buttons again, and the step shown, if it was hidden, moves to the next one shown.
    const refresh = () => requestAnimationFrame(() => {
        state.steps.forEach((step) => {
            if (step.navItem.classList.contains('has-error') && formStepControls(step).every((el) => el.checkValidity())) {
                step.navItem.classList.remove('has-error');
            }
        });
        if (isFormStepHidden(state.steps[state.current])) {
            showFormStep(state, state.current, { scroll: false });
        } else {
            updateFormStepsNav(state);
        }
    });
    formElement.addEventListener('change', refresh);
    formElement.addEventListener('input', refresh);

    // The signed-in person: on the form (the Blade component), else the page (a form built in a window).
    formElement.dataset.viewer = formElement.dataset.viewer || document.querySelector('meta[name="iq-viewer"]')?.content || '';
    if (!editing && formElement.dataset.viewer) {
        restoreFormStepsDraft(state);
        bindFormStepsDraft(state);
    }

    // Enter in a field: the next step, not Save, until the last step (Save itself
    // saves where it shows on every step: editing, steps down the side).
    formElement.addEventListener('submit', (event) => {
        const saving = state.side && state.editing && (state.savePressed || state.buttons.submits.includes(event.submitter));
        if (!saving && state.current < lastVisibleStep(state)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            goToNextStep(state);
        }
    }, true);

    // The server refused the form: open the step with the first field it named.
    window.addEventListener('lab-form:submit-failed', (event) => {
        if (event.detail?.formId === formElement.id) {
            setTimeout(() => openStepOfFirstError(state), 0);
        }
    });
    window.addEventListener('lab-form:submitted', (event) => {
        if (event.detail?.formId === formElement.id) {
            clearFormStepsDraft(state);
        }
    });

    const fromUrl = stepIndexFromUrl(state);
    showFormStep(state, fromUrl !== null && fromUrl <= state.reached ? fromUrl : (editing ? 0 : state.reached), { scroll: false });

    formElement.__steps = {
        show: (index) => goToFormStep(state, index),
        next: () => goToNextStep(state),
        back: () => goToPreviousStep(state),
        openInvalid: () => openStepOfFirstInvalid(state),
        get current() { return state.current; },
    };
    return formElement.__steps;
}

/** The steps: [{key, label, sections: [element], review}] in the order of the form. */
function buildFormSteps(formElement, formMeta) {
    const sectionMeta = new Map((formMeta.fields || [])
        .filter((field) => field?.type === 'section')
        .map((field) => [String(field.id), field]));
    const steps = [];
    const byKey = new Map();

    formElement.querySelectorAll('.lab-form-section').forEach((section) => {
        if (section.parentElement?.closest('.lab-form-section')) {
            return; // a section inside a section belongs to that one
        }
        const meta = sectionMeta.get(String(section.dataset.sectionId)) || {};
        const key = String(meta.step || meta.id || section.dataset.sectionId || `step-${steps.length + 1}`);
        let step = byKey.get(key);
        if (!step) {
            step = { key, label: meta.stepLabel || meta.label || `Step ${steps.length + 1}`, sections: [], sectionIds: [], review: false, optional: false };
            byKey.set(key, step);
            steps.push(step);
        }
        step.sections.push(section);
        step.sectionIds.push(String(section.dataset.sectionId));
        step.review = step.review || meta.review === true;
        step.optional = step.optional || meta.optional === true;
    });

    return steps;
}

/** Hidden by a condition (the section's showWhen); the stepper itself hides with d-none. */
function isFormStepHidden(step) {
    return step.sections.every((section) => section.style.display === 'none');
}

function visibleStepIndexes(state) {
    return state.steps.map((step, index) => (isFormStepHidden(step) ? null : index)).filter((index) => index !== null);
}

function lastVisibleStep(state) {
    const visible = visibleStepIndexes(state);
    return visible.length ? visible[visible.length - 1] : state.steps.length - 1;
}

/**
 * The steps: a numbered row at the top (on phones: "Step 2 of 4 · Tickets"), or
 * with "stepsNav": "side" a line of nodes down the left (bindFormStepsSideLayout).
 */
function renderFormStepsNav(state) {
    const nav = document.createElement('nav');
    nav.className = 'col-12 lab-form-steps';
    nav.setAttribute('aria-label', 'Steps');

    const compact = document.createElement('div');
    compact.className = 'lab-form-steps-compact small text-body-secondary';
    nav.appendChild(compact);

    const list = document.createElement('ol');
    list.className = 'lab-form-steps-list';
    state.steps.forEach((step, index) => {
        const item = document.createElement('li');
        item.className = 'lab-form-steps-item';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'lab-form-steps-button';
        button.innerHTML = '<span class="lab-form-steps-number"><span class="lab-form-steps-digit"></span><i class="fas fa-check lab-form-steps-check" aria-hidden="true"></i></span>'
            + '<span class="lab-form-steps-text"><span class="lab-form-steps-label"></span><span class="lab-form-steps-sub"></span></span>';
        button.querySelector('.lab-form-steps-digit').textContent = String(index + 1);
        button.querySelector('.lab-form-steps-label').textContent = step.label;
        button.addEventListener('click', () => goToFormStep(state, index));
        item.appendChild(button);
        list.appendChild(item);
        step.navItem = item;
        step.navButton = button;
        step.navSub = button.querySelector('.lab-form-steps-sub');
    });
    nav.appendChild(list);

    state.formElement.insertBefore(nav, state.formElement.firstChild);
    return { nav, compact };
}

/**
 * "stepsNav": "side": the steps down the left of the form, while the form is
 * wide enough for both (else the row at the top, as on a phone).
 */
function bindFormStepsSideLayout(state) {
    const { formElement } = state;
    const apply = () => {
        const width = (formElement.parentElement || formElement).getBoundingClientRect().width;
        const side = width >= 600;
        formElement.classList.toggle('lab-form-steps-side', side);
        state.nav.nav.classList.toggle('lab-form-steps-vertical', side);
    };
    apply();
    if (typeof ResizeObserver === 'function') {
        new ResizeObserver(() => apply()).observe(formElement.parentElement || formElement);
    }
}

/** The form's own Save: in it, outside with form="…", or a window's (form.__submitButton). */
function findFormStepsSubmits(formElement) {
    return [
        ...formElement.querySelectorAll('[type="submit"]'),
        ...document.querySelectorAll(`[type="submit"][form="${CSS.escape(formElement.id)}"]`),
        ...(formElement.__submitButton ? [formElement.__submitButton] : []),
    ].filter((el, i, all) => el && all.indexOf(el) === i);
}

/** Save pressed (not Enter in a field): known while its submit runs. */
function watchFormStepsSave(state, submits) {
    submits.forEach((button) => {
        if (button.__stepsWatched) {
            return;
        }
        button.__stepsWatched = true;
        button.addEventListener('click', () => {
            state.savePressed = true;
            setTimeout(() => { state.savePressed = false; }, 0);
        }, true);
    });
}

/**
 * Back and Next beside the form's own Save (Save shows on the last step only).
 * A window adds its buttons after the form is drawn: Back and Next wait in a
 * row of their own, then move beside them.
 */
function renderFormStepsButtons(state) {
    const { formElement } = state;
    const submits = findFormStepsSubmits(formElement);

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn btn-sm btn-outline-secondary lab-form-steps-back';
    back.innerHTML = '<i class="fas fa-fw fa-arrow-left"></i> Back';
    back.addEventListener('click', () => goToPreviousStep(state));

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn-sm btn-primary lab-form-steps-next';
    next.innerHTML = 'Next <i class="fas fa-fw fa-arrow-right"></i>';
    next.addEventListener('click', () => goToNextStep(state));

    watchFormStepsSave(state, submits);
    const host = submits[0]?.parentElement;
    if (host) {
        host.insertBefore(back, host.firstChild);
        submits[0].after(next);
        // Back on the left, the rest on the right.
        back.classList.add('me-auto');
        if (getComputedStyle(host).display !== 'flex') {
            host.classList.add('d-flex', 'align-items-center', 'gap-2');
        }
    } else {
        const bar = document.createElement('div');
        bar.className = 'col-12 d-flex align-items-center gap-2 lab-form-actions';
        back.classList.add('me-auto');
        bar.append(back, next);
        formElement.appendChild(bar);
        waitForFormStepsSubmits(state, bar);
    }

    return { back, next, submits };
}

/** The window's Save appeared: Back and Next go beside it, and Save follows the steps. */
function waitForFormStepsSubmits(state, bar) {
    if (typeof MutationObserver !== 'function') {
        return;
    }
    const observer = new MutationObserver(() => {
        const submits = findFormStepsSubmits(state.formElement);
        if (!submits.length || !state.buttons) {
            return;
        }
        observer.disconnect();
        const { back, next } = state.buttons;
        submits[0].parentElement.insertBefore(back, submits[0].parentElement.firstChild);
        submits[0].after(next);
        bar.remove();
        state.buttons.submits = submits;
        watchFormStepsSave(state, submits);
        updateFormStepsNav(state);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 10000);
}

function showFormStep(state, index, { scroll = true } = {}) {
    const visible = visibleStepIndexes(state);
    if (!visible.length) {
        return;
    }
    // A hidden step: the next one shown (or the one before, at the end).
    if (!visible.includes(index)) {
        index = visible.find((i) => i > index) ?? visible.filter((i) => i < index).pop() ?? visible[0];
    }

    state.current = index;
    state.reached = Math.max(state.reached, index);

    state.steps.forEach((step, i) => {
        step.sections.forEach((section) => {
            section.classList.toggle('d-none', i !== index);
        });
    });
    updateFormStepsNav(state);

    if (state.steps[index].review) {
        renderFormStepsReview(state, index);
    }

    writeStepToUrl(state.steps[index].key, index === visible[0], state);

    if (scroll) {
        const top = state.nav.nav.getBoundingClientRect().top + window.scrollY - 80;
        if (top < window.scrollY) {
            window.scrollTo({ top, behavior: 'smooth' });
        }
    }
}

/**
 * The steps' nodes, the "Step 2 of 4" line and the buttons, for the step shown
 * (again when a choice shows or hides a step).
 */
function updateFormStepsNav(state) {
    const index = state.current;
    const visible = visibleStepIndexes(state);
    if (!visible.length) {
        return;
    }

    state.steps.forEach((step, i) => {
        step.navItem.hidden = isFormStepHidden(step);
        // Numbered among the steps shown: a hidden step leaves no gap (1, 2, 3, not 1, 2, 4).
        const digit = step.navItem.querySelector('.lab-form-steps-digit');
        if (digit && !step.navItem.hidden) {
            digit.textContent = String(visible.indexOf(i) + 1);
        }
        step.navItem.classList.toggle('is-current', i === index);
        step.navItem.classList.toggle('is-done', i !== index && (i < index || state.editing || i <= state.reached));
        step.navItem.classList.toggle('is-optional', step.optional);
        step.navButton.setAttribute('aria-current', i === index ? 'step' : 'false');
        step.navSub.textContent = step.navItem.classList.contains('has-error')
            ? 'Something is missing'
            : (step.optional ? 'Optional' : '');
    });

    const position = Math.max(visible.indexOf(index), 0) + 1;
    state.nav.compact.textContent = `Step ${position} of ${visible.length} · ${state.steps[index].label}`;

    // Editing with the steps down the side: Save on every step (change one part, save).
    const last = index === lastVisibleStep(state);
    const saveHere = last || (state.side && state.editing);
    state.buttons.back.classList.toggle('invisible', index === visible[0]);
    state.buttons.next.classList.toggle('d-none', last);
    state.buttons.next.classList.toggle('btn-primary', !saveHere);
    state.buttons.next.classList.toggle('btn-outline-secondary', saveHere);
    state.buttons.submits.forEach((button) => button.classList.toggle('d-none', !saveHere));
}

/**
 * A step chosen in the steps: one before (or this one) opens; one further on
 * opens when nothing is missing in the steps on the way (else the first of
 * them opens, showing what is missing).
 */
function goToFormStep(state, index) {
    if (index <= state.current) {
        showFormStep(state, index);
        return true;
    }
    const between = visibleStepIndexes(state).filter((i) => i >= state.current && i < index);
    for (const i of between) {
        if (formStepControls(state.steps[i]).some((el) => !el.checkValidity())) {
            if (i !== state.current) {
                showFormStep(state, i);
            }
            validateFormStep(state, i);
            return false;
        }
        state.steps[i].navItem.classList.remove('has-error');
    }
    showFormStep(state, index);
    return true;
}

function goToNextStep(state) {
    if (!validateFormStep(state, state.current)) {
        return false;
    }
    const visible = visibleStepIndexes(state);
    const next = visible.find((i) => i > state.current);
    if (next !== undefined) {
        showFormStep(state, next);
    } else {
        // The steps after this one were hidden meanwhile: this is the last, Save shows.
        updateFormStepsNav(state);
    }
    return true;
}

function goToPreviousStep(state) {
    const visible = visibleStepIndexes(state);
    const previous = visible.filter((i) => i < state.current).pop();
    if (previous !== undefined) {
        showFormStep(state, previous);
    }
}

/** The fields someone can fill in a step (not hidden by a condition). */
function formStepControls(step) {
    return step.sections.flatMap((section) => [...section.querySelectorAll('input, select, textarea')])
        .filter((el) => !el.disabled && el.type !== 'hidden' && !isHiddenInsideStep(el));
}

function isHiddenInsideStep(el) {
    for (let node = el.parentElement; node && !node.classList?.contains('lab-form-section'); node = node.parentElement) {
        if (node.style?.display === 'none' || node.classList?.contains('d-none')) {
            return true;
        }
    }
    return false;
}

/** Checks the step shown; marks what is missing and goes to the first one. */
function validateFormStep(state, index) {
    const step = state.steps[index];
    const invalid = formStepControls(step).filter((el) => !el.checkValidity());
    step.sections.forEach((section) => section.classList.toggle('was-validated', invalid.length > 0));
    step.navItem.classList.toggle('has-error', invalid.length > 0);
    updateFormStepsNav(state);
    if (invalid.length) {
        invalid[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        invalid[0].focus({ preventScroll: true });
        return false;
    }
    step.sections.forEach((section) => section.classList.remove('was-validated'));
    return true;
}

/** Save pressed with a field missing in another step: open that step. */
function openStepOfFirstInvalid(state) {
    for (const index of visibleStepIndexes(state)) {
        if (formStepControls(state.steps[index]).some((el) => !el.checkValidity())) {
            showFormStep(state, index);
            validateFormStep(state, index);
            return true;
        }
    }
    return false;
}

/** The server named a field: open its step. */
function openStepOfFirstError(state) {
    const invalid = state.formElement.querySelector('.is-invalid, [aria-invalid="true"]');
    const section = invalid?.closest('.lab-form-section');
    const index = section ? state.steps.findIndex((step) => step.sections.includes(section)) : -1;
    if (index >= 0) {
        state.steps[index].navItem.classList.add('has-error');
    }
    if (index >= 0 && index !== state.current) {
        state.reached = Math.max(state.reached, index);
        showFormStep(state, index);
        invalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        updateFormStepsNav(state);
    }
}

/* ---- Review: what the steps before hold, each with Edit ---- */

function renderFormStepsReview(state, reviewIndex) {
    const host = state.steps[reviewIndex].sections[0].querySelector('.lab-form-section-body')
        || state.steps[reviewIndex].sections[0];
    host.querySelector(':scope > .lab-form-steps-review')?.remove();

    const review = document.createElement('div');
    review.className = 'col-12 lab-form-steps-review';
    const fieldsBySection = formStepsFieldsBySection(state.formMeta);

    visibleStepIndexes(state).filter((i) => i < reviewIndex).forEach((index) => {
        const step = state.steps[index];
        const card = document.createElement('div');
        card.className = 'lab-form-steps-review-step';
        const head = document.createElement('div');
        head.className = 'd-flex align-items-center justify-content-between mb-1';
        const title = document.createElement('div');
        title.className = 'fw-semibold';
        title.textContent = step.label;
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'btn btn-sm btn-link p-0 text-decoration-none';
        edit.innerHTML = '<i class="fas fa-fw fa-pen"></i> Edit';
        edit.addEventListener('click', () => showFormStep(state, index));
        head.append(title, edit);
        card.appendChild(head);

        const list = document.createElement('dl');
        list.className = 'row small mb-0';
        step.sectionIds.forEach((sectionId) => {
            (fieldsBySection.get(sectionId) || []).forEach((field) => {
                const shown = formStepsDisplayValue(state.formElement, field);
                if (shown === null) {
                    return;
                }
                const dt = document.createElement('dt');
                dt.className = 'col-sm-4 fw-normal text-body-secondary';
                dt.textContent = field.label || field.id;
                const dd = document.createElement('dd');
                dd.className = 'col-sm-8 mb-1 text-break';
                // A repeater: a line for each row (each as text, never as HTML).
                if (Array.isArray(shown)) {
                    shown.forEach((text) => {
                        const line = document.createElement('div');
                        line.textContent = text;
                        dd.appendChild(line);
                    });
                } else if (shown && typeof shown === 'object' && 'color' in shown) {
                    // A colour: a dot of it (only a #rrggbb value is used as a colour) and its code.
                    const swatch = document.createElement('span');
                    swatch.className = 'd-inline-flex align-items-center gap-2';
                    const dot = document.createElement('span');
                    dot.style.cssText = 'display:inline-block;width:1rem;height:1rem;border-radius:50%;border:1px solid rgba(0,0,0,.18)';
                    if (/^#[0-9a-f]{6}$/i.test(shown.color)) {
                        dot.style.backgroundColor = shown.color;
                    }
                    swatch.append(dot, document.createTextNode(shown.color));
                    dd.appendChild(swatch);
                } else {
                    dd.textContent = shown;
                }
                list.append(dt, dd);
            });
        });
        if (!list.children.length) {
            const none = document.createElement('div');
            none.className = 'small text-body-secondary';
            none.textContent = 'Nothing filled in.';
            card.appendChild(none);
        } else {
            card.appendChild(list);
        }
        review.appendChild(card);
    });

    host.insertBefore(review, host.firstChild);
}

/** Section id → its fields (the fields after a section, until the next one). */
function formStepsFieldsBySection(formMeta) {
    const map = new Map();
    let current = null;
    (formMeta.fields || []).forEach((field) => {
        if (field?.type === 'section') {
            current = String(field.id);
            map.set(current, []);
        } else if (current && field?.type !== 'hidden' && field?.type !== 'spacer' && field?.label) {
            map.get(current).push(field);
        }
    });
    return map;
}

/** What a field holds, as the person reads it (a repeater: a line per row); null: leave it out (hidden or empty). */
function formStepsDisplayValue(formElement, field) {
    const name = CSS.escape(field.id);
    const scope = formElement;

    // A password is never shown (by its schema type, so the eye button can't reveal it here).
    if (field.type === 'password') {
        const typed = [...scope.querySelectorAll(`[name="${name}"]`)].some((el) => el.value !== '');
        return typed ? '••••••••' : null;
    }

    if (field.type === 'repeater') {
        const container = scope.querySelector(`[data-repeater-for="${name}"]`);
        if (!container || isHiddenInsideStep(container)) {
            return null;
        }
        const lines = [...container.querySelectorAll('.lab-repeater-row')]
            .map((row) => formStepsRowText(row, field)).filter(Boolean);
        return lines.length ? lines : null;
    }

    const controls = [...scope.querySelectorAll(`[name="${name}"], [name="${name}[]"]`)]
        .filter((el) => el.type !== 'hidden');
    if (!controls.length || controls.every((el) => isHiddenInsideStep(el) || el.closest('[style*="display: none"]'))) {
        return null;
    }
    const first = controls[0];
    const labelOf = (el) => scope.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent?.trim() || el.value;

    if (first.type === 'checkbox' && controls.length === 1 && !field.options && !field.optionsFrom) {
        return first.checked ? 'Yes' : 'No';
    }
    if (first.type === 'checkbox' || first.type === 'radio') {
        const chosen = controls.filter((el) => el.checked).map(labelOf);
        return chosen.length ? chosen.join(', ') : null;
    }
    if (first.tagName === 'SELECT') {
        const text = [...first.selectedOptions].map((o) => o.textContent.trim()).filter(Boolean).join(', ');
        return first.value === '' ? null : text || null;
    }
    if (first.type === 'file') {
        return first.files?.length ? [...first.files].map((f) => f.name).join(', ') : null;
    }
    if (first.type === 'color') {
        return first.value ? { color: String(first.value) } : null; // drawn as a dot by renderFormStepsReview()
    }
    const value = String(first.value || '').trim();
    if (!value) {
        return null;
    }
    if (first.type === 'datetime-local' || first.type === 'date') {
        const date = new Date(first.type === 'date' ? `${value}T00:00` : value);
        if (!Number.isNaN(date.getTime())) {
            return first.type === 'date'
                ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
                : date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        }
    }
    return value.length > 160 ? `${value.slice(0, 157)}…` : value;
}

/** One repeater row in a line: "Standard · Price, ₹: 600 · Who it's for: Adults" (what is empty or left at its default isn't said). */
function formStepsRowText(row, field) {
    const parts = [];
    (field.fields || []).forEach((sub) => {
        const el = sub?.id && sub.type !== 'hidden' ? row.querySelector(`[data-repeater-field="${CSS.escape(sub.id)}"]`) : null;
        if (!el || el.disabled) {
            return;
        }
        if (el.type === 'checkbox') {
            if (el.checked) {
                parts.push(sub.label || sub.id);
            }
            return;
        }
        const value = String(el.value ?? '').trim();
        if (value === '' || (sub.default !== undefined && value === String(sub.default))) {
            return;
        }
        const shown = el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent.trim() || value) : value;
        // The first one names the row (e.g. the ticket's name): no label.
        parts.push(parts.length ? `${sub.label || sub.id}: ${shown}` : shown);
    });
    return parts.join(' · ');
}

/* ---- The step in the address: ?step=tickets ---- */

/**
 * A steps form in a window (modal) keeps its step to itself: the page behind it has its own
 * address (a table there sends every query parameter it doesn't know to its data_url).
 */
function formStepsInModal(state) {
    return state?.formMeta?.renderMode === 'modal' || Boolean(state?.formElement?.closest?.('.modal'));
}

function stepIndexFromUrl(state) {
    if (formStepsInModal(state)) {
        return null;
    }
    try {
        const key = new URL(window.location.href).searchParams.get('step');
        const index = key ? state.steps.findIndex((step) => step.key === key) : -1;
        return index >= 0 ? index : null;
    } catch (e) {
        return null;
    }
}

function writeStepToUrl(key, isFirst, state = null) {
    if (formStepsInModal(state)) {
        return;
    }
    try {
        const url = new URL(window.location.href);
        if (isFirst) {
            url.searchParams.delete('step');
        } else {
            url.searchParams.set('step', key);
        }
        const next = url.pathname + url.search + url.hash;
        if (next !== window.location.pathname + window.location.search + window.location.hash) {
            history.replaceState(history.state, '', next);
        }
    } catch (e) {
        // The address stays as it is.
    }
}

/* ---- Creating: what was typed, kept on this browser until saved ---- */

/** Each person's (data-viewer) and each page's own (its address, e.g. under one parent). */
function formStepsDraftKey(state) {
    return `${FORM_STEPS_DRAFT_PREFIX}${state.formElement.dataset.viewer}:${window.location.pathname}:${state.formElement.id}`;
}

/** The schema's password fields: never kept or shown, also while shown as text (eye button). */
function formStepsPasswordNames(state) {
    return new Set((state.formMeta?.fields || []).filter((f) => f?.type === 'password').map((f) => f.id));
}

function formStepsDraftControls(state) {
    const passwords = formStepsPasswordNames(state);
    return [...state.formElement.querySelectorAll('input[name], select[name], textarea[name]')]
        .filter((el) => el.type !== 'hidden' && el.type !== 'file' && el.type !== 'password'
            && !passwords.has(el.name.replace(/\[\]$/, ''))
            && !el.closest('.lab-repeater') && el.name !== 'form_id');
}

/** The fields the page filled in itself (its formData): a draft never replaces them. */
function formStepsPageFilled(state) {
    let data = {};
    try {
        data = JSON.parse(state.formElement.__pageFormData || state.formElement.dataset.formData || '{}') || {};
    } catch (e) {
        data = {};
    }
    return new Set(Object.keys(data).filter((key) => {
        const value = data[key];
        return value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);
    }));
}

function bindFormStepsDraft(state) {
    const save = () => {
        if (state.draftDone) {
            return;
        }
        clearTimeout(state.draftTimer);
        state.draftTimer = setTimeout(() => {
            if (state.draftDone) {
                return;
            }
            const values = {};
            formStepsDraftControls(state).forEach((el) => {
                if (el.type === 'checkbox' || el.type === 'radio') {
                    if (el.checked) {
                        (values[el.name] = values[el.name] || []).push(el.value);
                    } else if (!(el.name in values)) {
                        values[el.name] = [];
                    }
                } else {
                    values[el.name] = el.value;
                }
            });
            try {
                window.localStorage.setItem(formStepsDraftKey(state), JSON.stringify({ at: Date.now(), step: state.steps[state.current]?.key, values }));
            } catch (e) {
                // Storage blocked: nothing is kept, the form still works.
            }
        }, 400);
    };
    state.formElement.addEventListener('input', save);
    state.formElement.addEventListener('change', save);
}

function restoreFormStepsDraft(state) {
    let draft = null;
    try {
        draft = JSON.parse(window.localStorage.getItem(formStepsDraftKey(state)) || 'null');
    } catch (e) {
        draft = null;
    }
    if (!draft?.values || Date.now() - (draft.at || 0) > 30 * 24 * 3600 * 1000) {
        return;
    }

    const pageFilled = formStepsPageFilled(state);
    formStepsDraftControls(state).forEach((el) => {
        if (!(el.name in draft.values) || pageFilled.has(el.name.replace(/\[\]$/, ''))) {
            return;
        }
        const value = draft.values[el.name];
        if (el.type === 'checkbox' || el.type === 'radio') {
            el.checked = Array.isArray(value) && value.includes(el.value);
        } else if (typeof value === 'string') {
            el.value = value;
        }
        el.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Filled steps up to where they were stay open.
    const stepIndex = state.steps.findIndex((step) => step.key === draft.step);
    if (stepIndex > 0) {
        state.reached = stepIndex;
        if (stepIndexFromUrl(state) === null) {
            writeStepToUrl(draft.step, false, state);
        }
    }

    const note = document.createElement('div');
    note.className = 'col-12 alert alert-info small py-2 mb-0 d-flex align-items-center justify-content-between gap-2 lab-form-steps-draft';
    note.innerHTML = '<span><i class="fas fa-fw fa-clock-rotate-left"></i> Continued where you left off.</span>';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn btn-sm btn-link p-0 text-decoration-none';
    reset.textContent = 'Start over';
    reset.addEventListener('click', () => {
        clearFormStepsDraft(state);
        writeStepToUrl('', true, state);
        window.location.reload();
    });
    note.appendChild(reset);
    state.nav.nav.after(note);
}

/** Saved (or Start over): forget it, and keep a pending write from bringing it back. */
function clearFormStepsDraft(state) {
    clearTimeout(state.draftTimer);
    state.draftDone = true;
    try {
        window.localStorage.removeItem(formStepsDraftKey(state));
    } catch (e) {
        // Nothing kept.
    }
}
