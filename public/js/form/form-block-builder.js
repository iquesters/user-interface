/**
 * form block builder functions setupFormBlock and addField ,addFieldSize functions
 */

/**
 * 
 * @param {*} formCol 
 * @param {*} formMeta 
*/
async function setupFormBlock(formCol, formMeta) {
    if (formMeta.fields) {
        const fragment = document.createElement(HTML_TAG.DIV)
        fragment.id = formCol.id + "-item"
        fragment.classList.add(STYLE_CLASS.FORM_BLOCK);
        // if (formMeta.placeholder) {
        //     fragment.classList.add(...['placeholder', formMeta.placeholder.color || DEFAULT_PLACEHOLDER_COLOR]);
        // }
        formCol.appendChild(fragment)

        // The form being set up; by id only for a caller that gave no element.
        const form = formMeta.formElement || document.getElementById(formMeta.id)
        wrapElement(form, fragment)

        // add formId hidden field
        const formIdInput = document.createElement(HTML_TAG.INPUT)
        formIdInput.type = INPUT_TYPE.HIDDEN
        formIdInput.name = INPUT_TYPE.FORMID
        formIdInput.value = formMeta.id
        formIdInput.setAttribute(ATTR_CONS.AUTOCOMPLETE,ATTR_CONS.OFF)
        form.appendChild(formIdInput)

        form.setAttribute(ATTR_CONS.METHOD, formMeta.method || 'POST')
        if (formMeta.endpoint) {
            form.setAttribute('action', formMeta.endpoint)
        }
        form.setAttribute(ATTR_CONS.ENTYPE, formMeta.enctype)
        // Suppress the browser's own validation popups so every error
        // — native constraint failures included — always renders through
        // our own error UI (applyDynamicFormFieldError / the submit
        // summary banner) instead of the browser's default bubble.
        form.noValidate = true
        // Single spacing source between stacked fields: g-1 on the row,
        // no per-field margin (see createFieldFragment) — avoids the two
        // stacking and producing an inconsistent-looking gap.
        form.classList.add(...[STYLE_CLASS.ROW, STYLE_CLASS.ROW_COLS_1, 'g-2', STYLE_CLASS.NEEDS_VALIDATION])
        // View mode: no divider lines, so give rows more air.
        if (typeof isFormReadOnly === 'function' && isFormReadOnly(formMeta)) {
            form.classList.add('gy-3');
        }

        // get form data
        let formData = form.dataset.formData
        if (formData) {
            formData = JSON.parse(formData)
            delete form.dataset.formData
        } else {
            window.uiDebug?.("data-form-data is not provided")
        }
        window.uiDebug?.("formData = " + formData)

        const entityUId = form.dataset.entityUid;
        let entityData = form.__entityDataCache || null;

        // A table row is not the record of a form with its own dataEndpoint (other keys): load it.
        if (isTableRowForOwnRecord(form, formMeta)) {
            formData = null;
            entityData = null;
        }

        if (!entityData && formData && typeof formData === 'object' && !Array.isArray(formData)) {
            entityData = formData;
        }

        if (!entityData && entityUId) {
            // Creating for a record ("uid_from"): the uid is that record's, there is none of the form's own yet.
            entityData = form.dataset.formMode === 'create' ? null : await fetchFormRecord(formMeta, entityUId);
        }

        if (entityData) {
            form.__entityDataCache = entityData;
        }

        await loadRemoteFieldOptions(formMeta, form.dataset.entityUid || null);

        // add fields to form (a section's fields go inside its panel)
        if (formMeta.fields && formMeta.fields.length > 0) {
            let target = form;
            formMeta.fields.forEach((field, index) => {
                if (!isFieldShownInMode(field, formMeta.formMode)) {
                    return;
                }
                applyModeRequired(field, formMeta.formMode);
                field._renderIndex = index;
                field._domId = buildFieldDomId(formMeta, field, index);
                field._resolvedSize = resolveFieldSizeConfig(field, formMeta);
                field.value = withFieldDefault(field, resolveFieldValue(field.id, formData, entityData), formMeta);
                if (field.type === 'file' && field.currentImage) {
                    field._currentImageUrl = resolveFieldValue(field.currentImage, formData, entityData);
                }
                if (isSectionField(field)) {
                    target = renderFormSection(field, form);
                    return;
                }
                addField(field, target, formMeta);
            });
        } else {
            // A form of only a button (e.g. "Cancel my registration") has no fields: fine.
            // APP_ENV exists only on the form builder page; elsewhere it isn't defined
            // and reading it threw, so the button was never set up.
            if (typeof APP_ENV !== 'undefined' && APP_ENV === 'dev') {
                const errorMessageContainer = document.getElementById("form-error-message");
                console.warn("No fields defined in formMeta for form:", formMeta.id);
                errorMessageContainer?.classList.add('alert', 'alert-warning');
                if (errorMessageContainer) {
                    errorMessageContainer.textContent = `⚠️ No fields defined in form: ${formMeta.id}`;
                }
            }
        }

        if (entityData) {
            renderEntityDataToForm(form, entityData);
        }

    }
}


async function addField(field, addTo,formMeta) {
    if (isSpacerField(field)) {
        renderFormSpacer(field, addTo);
        return;
    }

    // "type": "preview": what the form will make, drawn by the server while it is filled in.
    if (isPreviewField(field)) {
        if (!(typeof isFormReadOnly === 'function' && isFormReadOnly(formMeta))) {
            renderPreviewField(field, addTo);
        }
        return;
    }


    if (field.type === INPUT_TYPE.HIDDEN) {
        const input = document.createElement(HTML_TAG.INPUT);
        input.type = INPUT_TYPE.HIDDEN;
        input.id = getFieldDomId(field);
        input.name = field.id;
        input.value = field.value || field.default || "";
        input.setAttribute(ATTR_CONS.AUTOCOMPLETE, ATTR_CONS.OFF);
        applyFieldValidation(field, input);
        addTo.appendChild(input);
        return;
    }

    // Repeatable group (repeater-field.js): its own edit and view rendering.
    if (typeof isRepeaterField === 'function' && isRepeaterField(field)) {
        renderRepeaterField(field, addTo, typeof isFormReadOnly === 'function' && isFormReadOnly(formMeta));
        return;
    }

    if (typeof isFormReadOnly === 'function' && isFormReadOnly(formMeta)) {
        renderReadOnlyField(field, addTo);
        return;
    }

    if (field.type === INPUT_TYPE.RADIO) {
        const fragment = createFieldFragment(field, addTo, [STYLE_CLASS.COLL_12, STYLE_CLASS.FORM_CHECK_GROUP]);

        if (field.label) {
            fragment.appendChild(createLabel(field.label, null, [STYLE_CLASS.FORM_LABEL], Boolean(field.required)));
        }

        if (Array.isArray(field.options) && field.display === 'buttons') {
            // "display": "buttons": the choices as a row of buttons (e.g. amounts: ₹500 · ₹1,000 · Other);
            // an option's "badge" (e.g. "Most chosen") shows on it, its "highlight": true makes it stand out.
            // An option with "clear": true (e.g. "No thanks") is not a choice: a plain text button, shown only
            // once something is picked, that un-picks it (nothing picked = nothing chosen).
            const row = document.createElement(HTML_TAG.DIV);
            row.className = 'd-flex flex-wrap gap-2 align-items-end ui-radio-buttons';
            field.options.forEach(opt => row.appendChild(opt.clear ? createClearButton(row, opt) : createOptionButton(field, opt)));
            const syncClear = () => {
                const picked = [...row.querySelectorAll('input[type="radio"]')].some(el => el.checked);
                row.querySelectorAll('.ui-radio-button-clear').forEach(btn => btn.classList.toggle('d-none', !picked));
            };
            row.addEventListener('change', syncClear);
            syncClear();
            fragment.appendChild(row);
        } else if (Array.isArray(field.options)) {
            // Short choices (e.g. Veg / Non-veg) sit on one row; "inline": true/false decides it.
            const inline = field.inline ?? (field.options.length <= 3 && field.options.every(opt => String(opt?.label ?? opt?.text ?? '').length <= 24));
            field.options.forEach(opt => {
                const option = createOptionInput(field, opt, INPUT_TYPE.RADIO);
                if (inline) option.classList.add('form-check-inline');
                fragment.appendChild(option);
            });
        }
        // ✅ Add helper text below radio group
        createHelperText(field, fragment);

        appendBackendError(field, fragment);
    }
    
    
    else if (field.type === INPUT_TYPE.SELECT || field.element === INPUT_TYPE.SELECT) {
        const fragment = createFieldFragment(field, addTo);
        
        // ✅ Label (same as radio & checkbox)
        if (field.label) {
            fragment.appendChild(createLabel(field.label, null, [STYLE_CLASS.FORM_LABEL], Boolean(field.required)));
        }

        // ✅ Create select element
        const select = createSelectInput(field);
        fragment.appendChild(select);

        // Options with "fill": picking one fills other fields in (e.g. "Start from: Theatre" draws its zones).
        if (Array.isArray(field.options) && field.options.some(opt => opt?.fill && typeof opt.fill === 'object')) {
            select.addEventListener('change', () => applyOptionFill(select, field));
        }

        // Apply select Frontend validation
        // applySelectValidation(field, select);

        // ✅ Laravel backend validation error
        if (window.formErrors && window.formErrors[field.id]) {
            select.classList.add('is-invalid'); // Bootstrap red border
            const errorDiv = document.createElement("div");
            errorDiv.classList.add("invalid-feedback");
            errorDiv.id = `${getFieldDomId(field)}-error`;
            errorDiv.textContent = window.formErrors[field.id][0]; // first error message
            formFloating.appendChild(errorDiv);
        }

        createHelperText(field, fragment);
    }
    
    
    else if (field.type === INPUT_TYPE.CHECKBOX) {
        const fragment = createFieldFragment(field, addTo, [STYLE_CLASS.COLL_12, STYLE_CLASS.FORM_CHECK_GROUP]);

        // ✅ Add helper text below checkbox or group
        
        // Opt-in per schema: "layout": "row" puts the label and its help on the left and the
        // options on the right, lined up from row to row (e.g. each message and its channels).
        const asRow = Array.isArray(field.options) && field.layout === 'row';
        if (Array.isArray(field.options)) {
            const text = asRow ? document.createElement(HTML_TAG.DIV) : fragment;
            // Opt-in per schema: "searchable": true, for a long list (e.g. the people of an event).
            const searchable = field.searchable === true && !asRow;
            const options = asRow || searchable ? document.createElement(HTML_TAG.DIV) : fragment;
            if (asRow) {
                fragment.classList.add('lab-check-row');
                text.className = 'lab-check-row-text';
                options.className = 'lab-check-row-options';
            }
            if (field.label) {
                text.appendChild(createLabel(field.label, null, asRow ? [STYLE_CLASS.FORM_LABEL, 'mb-0'] : [STYLE_CLASS.FORM_LABEL], Boolean(field.required)));
            }
            if (asRow) {
                createHelperText(field, text);
            }
            field.options.forEach(opt => {
                const option = createOptionInput(field, opt, INPUT_TYPE.CHECKBOX);
                // Opt-in per schema: "inline": true puts the options on one row (e.g. Email,
                // WhatsApp, Mobile); "switches": true draws them as on/off switches.
                if (field.inline === true && !asRow) option.classList.add('form-check-inline');
                if (field.switches === true) {
                    option.classList.add('form-switch');
                    option.querySelector('input')?.setAttribute('role', 'switch');
                }
                options.appendChild(option);
            });
            if (asRow) {
                fragment.append(text, options);
            }
            if (searchable) {
                addSearchableOptions(field, options, fragment);
            }
        } else {
            const div = createOptionInput(field, { value: 1, label: field.label }, INPUT_TYPE.CHECKBOX);
            fragment.appendChild(div);
        }
        if (!asRow) {
            createHelperText(field, fragment);
        }
        
    }

    else if (field.type === INPUT_TYPE.TEXTAREA) {
        const fragment = createFieldFragment(field, addTo);
        

        // ✅ CHECK: Use floatinglabel from form schema to determine layout
        const useFloatingLabel = formMeta.floatinglabel === true;

        const { formContainer, inputElement: textarea } = createFormFieldContainer(field, useFloatingLabel, HTML_TAG.TEXTAREA);
        fragment.appendChild(formContainer);
        

        // Apply textarea Frontend validation
        // applyTextareaValidation(field, textarea);
        if (field.rows) {
            textarea.setAttribute('rows', field.rows);
        }
        formContainer.appendChild(textarea);
        // "showCount" (opt-in): typing stops at maxLength, with "120 / 5000" under the box.
        if (field.showCount && field.maxLength) {
            attachCharCount(textarea, field, formContainer);
        }

        // ✅ ERROR HANDLING: Same for both structures
        if (window.formErrors && window.formErrors[field.id]) {
            textarea.classList.add('is-invalid');
            const errorDiv = document.createElement("div");
            errorDiv.classList.add("invalid-feedback");
            errorDiv.id = `${getFieldDomId(field)}-error`;
            errorDiv.textContent = window.formErrors[field.id][0];
            formContainer.appendChild(errorDiv);
        }

        // ✅ HELPER TEXT: Conditional placement
        createHelperText(field, fragment);

        // Add info and feedback together
        appendFieldInfoAndFeedback(field, formContainer);
    }

    // For Datalist
    else if (field.type === INPUT_TYPE.DATALIST) {
        const fragment = createFieldFragment(field, addTo);
        

        // ✅ CHECK: Use floatinglabel from form schema to determine layout
        const useFloatingLabel = formMeta.floatinglabel === true;
        
    
        const { formContainer, inputElement: input } = createFormFieldContainer(field, useFloatingLabel);
        input.setAttribute(ATTR_CONS.LIST, `${getFieldDomId(field)}${SUFFIX.LIST}`);
        fragment.appendChild(formContainer);

        const datalist = document.createElement(HTML_TAG.DATALIST);
        datalist.id = `${getFieldDomId(field)}${SUFFIX.LIST}`;

        if (Array.isArray(field.options)) {
            field.options.forEach(opt => {
                const option = document.createElement(HTML_TAG.OPTION);
                option.value = opt;
                datalist.appendChild(option);
            });
        }

        formContainer.appendChild(datalist);

        // ✅ VALIDATION: Apply datalist validation
        // if (typeof applyDatalistValidation === "function") {
        //     // applyDatalistValidation(field, input, datalist);
        // }


        // ✅ ERROR HANDLING: Same for both structures
        if (window.formErrors && window.formErrors[field.id]) {
            input.classList.add('is-invalid');
            const errorDiv = document.createElement("div");
            errorDiv.classList.add("invalid-feedback");
            errorDiv.id = `${getFieldDomId(field)}-error`;
            errorDiv.textContent = window.formErrors[field.id][0];
            formContainer.appendChild(errorDiv);
        }

        // ✅ HELPER TEXT: Conditional placement
        createHelperText(field, fragment);

        // Add info and feedback together
        appendFieldInfoAndFeedback(field, formContainer);
    }

    // For all other input types (text, email, password, number, date, file, etc.)
    else if (field.type && field.label) {
        const fragment = createFieldFragment(field, addTo);

        // ✅ CHECK: Use floatinglabel from form schema to determine layout
        const useFloatingLabel =  formMeta.floatinglabel === true;


         // ✅ READ-ONLY MODE: show only value, no input/label
        if (formMeta.formEdit === false) {
            const valueDiv = document.createElement(HTML_TAG.DIV);
            valueDiv.textContent = field.value || "—";
            valueDiv.dataset.fieldId = field.id;
            valueDiv.classList.add('form-control-plaintext');
            fragment.appendChild(valueDiv);
            addTo.appendChild(fragment);
            return;
        }
        
        // // ✅ CONDITIONAL: Create container with appropriate class
        const { formContainer, inputElement: input } = createFormFieldContainer(field, useFloatingLabel);
        input.type = field.type;
        input.value = field.value || "";
        // "readonly": shown in edit mode but not editable (e.g. the account email).
        if (field.readonly === true) {
            input.readOnly = true;
            input.classList.add('bg-body-tertiary');
        }
        fragment.appendChild(formContainer);

        // "swatches": ["#9955BB", …] (a colour field, opt-in): one click picks a ready colour;
        // the picker beside them stays for any other.
        if (field.type === 'color' && Array.isArray(field.swatches) && field.swatches.length > 0) {
            attachColorSwatches(input, field, fragment);
        }

        // "crop": choose the area of an image before it is uploaded; with "frame", in a fixed shape.
        // Its help (the suggested size) then stays right under the field, above the picture.
        const framed = field.type === 'file' && field.crop && field.crop.frame && typeof attachImageFrame === 'function';
        if (framed) {
            createHelperText(field, fragment);
            attachImageFrame(input, field, fragment);
        } else if (field.type === 'file' && field.crop && typeof attachImageCrop === 'function') {
            attachImageCrop(input, field, fragment);
        }

        // "showCount" (opt-in, with maxLength): "12 / 150" under the box.
        if (field.showCount && field.maxLength && typeof input.value === 'string' && field.type !== 'file') {
            attachCharCount(input, field, formContainer);
        }

        // "currentImage": "logo_url" (a file field, opt-in): the picture saved now (that key
        // of the form's data) shown under the input; a newly chosen picture shows instead.
        if (field.type === 'file' && field.currentImage) {
            attachCurrentImage(input, field, fragment);
        }

        // "codeField": "phone_code" (a mobile, opt-in): the country code in the same box;
        // "verify": "self" (the person's own email or mobile, opt-in): Verify, then a green tick.
        // See contact-field.js.
        if ((field.codeField || field.verify === 'self') && typeof attachContactField === 'function') {
            attachContactField(input, field, fragment, addTo);
        }

        // ✅ Password fields get a show/hide toggle, matching the classic
        // auth forms. The click handling itself is a shared, delegated
        // listener (see layouts/common/script.blade.php) that looks for
        // .toggle-password buttons anywhere in the document.
        if (field.type === INPUT_TYPE.PASSWORD) {
            const inputGroup = document.createElement(HTML_TAG.DIV);
            inputGroup.classList.add('input-group');
            input.replaceWith(inputGroup);
            inputGroup.appendChild(input);

            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.classList.add('btn', 'btn-outline-secondary', 'toggle-password');
            const toggleIcon = document.createElement('i');
            toggleIcon.classList.add('fas', 'fa-eye-slash');
            toggleBtn.appendChild(toggleIcon);
            inputGroup.appendChild(toggleBtn);
        }

        // Reserve this field's message space up front (before any error or
        // live hint ever appears) so showing/clearing one later never
        // shifts the form's height.
        getOrCreateFieldMessageSlot(getFieldDomId(field), fragment);

        // // Frontend validation
        applyFieldValidation(field, input);
        // // formContainer.appendChild(input);
       
        
 
        if (!framed) {
            createHelperText(field, fragment);
        }

        // Add info and feedback together
        appendFieldInfoAndFeedback(field, formContainer);
    }

}

/** A colour field's ready colours: round buttons under it, the chosen one ringed. */
/**
 * "showCount" with "maxLength" on a text box or textarea: no more than maxLength characters
 * can be typed or pasted, and "120 / 5000" under it says how many are used (red at the limit).
 */
function attachCharCount(control, field, container) {
    const max = Number(field.maxLength);
    if (!(max > 0)) {
        return;
    }
    control.maxLength = max;
    const count = document.createElement('div');
    count.className = 'lab-char-count form-text text-end small';
    count.setAttribute('aria-live', 'polite');
    const update = () => {
        const used = (control.value || '').length;
        count.textContent = `${used.toLocaleString()} / ${max.toLocaleString()}`;
        count.classList.toggle('text-danger', used >= max);
        count.classList.toggle('text-body-secondary', used < max);
    };
    control.addEventListener('input', update);
    // Filled in after it was drawn (edit mode): count once the value is there.
    setTimeout(update, 0);
    update();
    container.appendChild(count);
}

/**
 * "currentImage" on a file field: under the input, the picture saved now (field._currentImageUrl,
 * from the form's data) with "Current"; choosing a file shows it instead ("New, saved with the
 * form"); nothing saved and nothing chosen: nothing shown. "currentImageShape": "wide" for a banner.
 * With "crop": { "frame": true }: in that shape, and a chosen picture shows in its box only.
 */
function attachCurrentImage(input, field, fragment) {
    const saved = typeof field._currentImageUrl === 'string' && field._currentImageUrl !== '' ? field._currentImageUrl : null;
    const framed = field.crop && field.crop.frame ? Number(field.crop.aspectRatio) || 1 : null;
    const wide = framed ? framed > 1.2 : field.currentImageShape === 'wide';
    const box = document.createElement('div');
    box.className = 'lab-current-image d-flex align-items-center gap-3 mt-2';
    const img = document.createElement('img');
    img.alt = '';
    img.className = 'rounded border bg-white';
    img.style.cssText = wide ? 'width: 240px; max-width: 100%; aspect-ratio: ' + (framed || '16 / 5') + '; object-fit: cover;' : 'width: 72px; height: 72px; object-fit: contain;';
    // The chosen file is drawn here, not loaded by an address made from it (no blob: URL in the page).
    const chosen = document.createElement('canvas');
    chosen.className = img.className + ' d-none';
    chosen.style.cssText = wide ? 'width: 240px; max-width: 100%; aspect-ratio: 16 / 5;' : 'width: 72px; height: 72px;';
    chosen.setAttribute('role', 'img');
    chosen.setAttribute('aria-label', 'The chosen picture');
    const note = document.createElement('span');
    note.className = 'small text-body-secondary';
    box.append(img, chosen, note);

    // Like the saved picture: a banner fills its box (cover), a logo fits in it (contain).
    const draw = bitmap => {
        const scale = window.devicePixelRatio > 1 ? 2 : 1;
        chosen.width = (wide ? 240 : 72) * scale;
        chosen.height = (wide ? 75 : 72) * scale;
        const ratio = (wide ? Math.max : Math.min)(chosen.width / bitmap.width, chosen.height / bitmap.height);
        const w = bitmap.width * ratio;
        const h = bitmap.height * ratio;
        const context = chosen.getContext('2d');
        context.clearRect(0, 0, chosen.width, chosen.height);
        context.drawImage(bitmap, (chosen.width - w) / 2, (chosen.height - h) / 2, w, h);
        if (typeof bitmap.close === 'function') {
            bitmap.close();
        }
    };

    let shown = 0;
    const show = () => {
        const turn = ++shown;
        const file = input.__croppedFile || (input.files && input.files[0]) || null;
        if (framed && file) {
            box.classList.add('d-none');
        } else if (file && /^image\//.test(file.type || '')) {
            note.textContent = 'New, saved with the form';
            img.classList.add('d-none');
            chosen.classList.add('d-none');
            box.classList.remove('d-none');
            if (typeof createImageBitmap === 'function') {
                // A picture the browser can't draw (e.g. SVG in some browsers): the note alone.
                createImageBitmap(file).then(bitmap => {
                    if (turn !== shown) {
                        return;
                    }
                    draw(bitmap);
                    chosen.classList.remove('d-none');
                }).catch(() => {});
            }
        } else if (saved) {
            chosen.classList.add('d-none');
            img.classList.remove('d-none');
            img.src = saved;
            note.textContent = 'Current';
            box.classList.remove('d-none');
        } else {
            box.classList.add('d-none');
        }
    };
    // A picture that can't load (removed meanwhile) isn't shown broken.
    img.addEventListener('error', () => box.classList.add('d-none'));
    input.addEventListener('change', show);
    show();
    fragment.appendChild(box);
}

function attachColorSwatches(input, field, fragment) {
    input.classList.add('form-control-color');
    const row = document.createElement('div');
    row.className = 'd-flex flex-wrap align-items-center gap-2 mt-2 lab-color-swatches';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', `${field.label || 'Colour'}: ready colours`);
    const mark = () => row.querySelectorAll('button').forEach(button => {
        const on = button.dataset.color.toLowerCase() === String(input.value || '').toLowerCase();
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        button.style.boxShadow = on ? '0 0 0 2px #fff, 0 0 0 4px var(--bs-primary)' : '0 0 0 1px rgba(0,0,0,.18)';
    });
    field.swatches.forEach(color => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.color = String(color);
        button.title = String(color);
        button.setAttribute('aria-label', `Colour ${color}`);
        button.style.cssText = `width:30px;height:30px;border-radius:50%;border:0;padding:0;background:${color};cursor:pointer;`;
        button.addEventListener('click', () => {
            input.value = String(color);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            mark();
        });
        row.appendChild(button);
    });
    input.addEventListener('input', mark);
    input.addEventListener('change', mark);
    fragment.appendChild(row);
    // The record's value may be filled in after drawing.
    mark();
    setTimeout(mark, 300);
}

function isSpacerField(field = {}) {
    return field?.type === INPUT_TYPE.SPACER || field?.type === CONSTANT.FORM_LAYOUT_SPACER_TYPE;
}

/**
 * A section starts a group of fields: {"id": "when", "type": "section",
 * "label": "When and where", "description": "Date, time and venue"}.
 * "highlight": true makes it stand out (a tinted panel with a heart), e.g. a donation.
 * It carries no value (like a spacer).
 */
function isSectionField(field = {}) {
    return field?.type === 'section';
}

/** Fields that only shape the layout: never submitted, never validated. */
function isLayoutField(field = {}) {
    return isSpacerField(field) || isSectionField(field) || isPreviewField(field);
}

function isPreviewField(field = {}) {
    return field?.type === 'preview';
}

/**
 * "type": "preview", "url": "/…/preview": a live picture of what the form will
 * make (e.g. a venue's seat plan). Shown while filling in (not in view mode):
 * the form's values are POSTed (JSON) to "url" ("{uid}": the form's record) a
 * moment after each change, and the answer's data.html is shown. Nothing is
 * saved; a preview that fails says so quietly and saving still works.
 */
function renderPreviewField(field, addTo) {
    const fragment = createFieldFragment(field, addTo);
    const box = document.createElement('div');
    box.className = 'lab-form-preview mb-1';
    if (field.label) {
        const label = document.createElement('div');
        label.className = 'form-label mb-1 d-flex align-items-center gap-2';
        const text = document.createElement('span');
        text.textContent = field.label;
        const status = document.createElement('span');
        status.className = 'small text-body-secondary fw-normal';
        status.dataset.previewStatus = '';
        label.append(text, status);
        box.appendChild(label);
    }
    const body = document.createElement('div');
    body.className = 'lab-form-preview-body border rounded p-2';
    body.style.minHeight = '4rem';
    body.style.overflowX = 'auto';
    body.innerHTML = '<p class="text-body-secondary small mb-0">Drawing…</p>';
    box.appendChild(body);
    fragment.appendChild(box);
    if (typeof createHelperText === 'function' && field.helperText) {
        createHelperText(field, fragment);
    }

    let tries = 0;
    const wire = () => {
        // On the page and with its schema (set once its fields are drawn).
        const form = box.closest('form');
        if (!form || !form.__formMeta) {
            if (++tries < 100) setTimeout(wire, 50);
            return;
        }
        let timer = null;
        let seq = 0;
        const status = box.querySelector('[data-preview-status]');
        const refresh = async () => {
            if (!box.isConnected || !form.__formMeta) {
                return;
            }
            const n = ++seq;
            if (status) status.textContent = 'Updating…';
            try {
                const url = String(field.url || '').replace('{uid}', encodeURIComponent(form.dataset.entityUid || ''));
                const token = form.querySelector('input[name="_token"]')?.value
                    || document.querySelector('meta[name="csrf-token"]')?.content || '';
                const response = await fetch(url, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-TOKEN': token },
                    body: JSON.stringify(serializeDynamicFormPayload(form, form.__formMeta)),
                });
                const json = await response.json();
                if (n !== seq) return;
                body.innerHTML = response.ok && typeof json?.data?.html === 'string'
                    ? json.data.html
                    : '<p class="text-body-secondary small mb-0">Nothing to show yet.</p>';
                if (status) status.textContent = '';
            } catch (e) {
                if (n !== seq) return;
                if (status) status.textContent = 'Could not update it (saving still works).';
            }
        };
        const later = (event) => {
            // Changes inside the preview itself (none expected) don't redraw it.
            if (box.contains(event.target)) return;
            clearTimeout(timer);
            timer = setTimeout(refresh, 600);
        };
        form.addEventListener('input', later);
        form.addEventListener('change', later);
        refresh();
    };
    setTimeout(wire, 0);
}

/**
 * A section: a soft panel with its title and description, and a grid for the
 * fields that follow it (until the next section). Returns that grid.
 */
function renderFormSection(field, addTo) {
    const section = document.createElement(HTML_TAG.DIV);
    section.id = `${getFieldDomId(field)}${SUFFIX.FIELD}`;
    section.className = 'col-12 lab-form-section';
    section.dataset.layoutType = 'section';
    // Found by its schema id (e.g. a page fills the "summary" section): [data-section-id="summary"].
    section.dataset.sectionId = field.id;
    // "highlight": true — a section to notice (e.g. an optional donation): a tinted panel.
    if (field.highlight) section.classList.add('lab-form-section-highlight');

    const header = document.createElement(HTML_TAG.DIV);
    header.className = 'lab-form-section-header';
    if (field.label) {
        const title = document.createElement('h6');
        title.className = 'lab-form-section-title';
        title.textContent = field.label;
        header.appendChild(title);
    }
    if (field.description) {
        const description = document.createElement('p');
        description.className = 'lab-form-section-description';
        description.textContent = field.description;
        header.appendChild(description);
    }
    section.appendChild(header);

    const grid = document.createElement(HTML_TAG.DIV);
    grid.className = 'row row-cols-1 g-3 lab-form-section-body';
    section.appendChild(grid);

    addTo.appendChild(section);
    return grid;
}

function renderFormSpacer(field, addTo) {
    const spacerField = {
        ...field,
        _resolvedSize: resolveSpacerSizeConfig(field),
    };
    const spacer = createFieldFragment(spacerField, addTo, STYLE_CLASS.FORM_SPACER);
    const spacerHeight = typeof field.height === 'string' && field.height.trim()
        ? field.height.trim()
        : CONSTANT.DEFAULT_FORM_SPACER_HEIGHT;

    spacer.setAttribute('aria-hidden', 'true');
    spacer.dataset.layoutType = CONSTANT.FORM_LAYOUT_SPACER_TYPE;

    if (spacerHeight !== CONSTANT.DEFAULT_FORM_SPACER_HEIGHT) {
        spacer.style.minHeight = spacerHeight;
    }
}

/**
 * View mode: a details grid (small muted label above the value, spacing
 * instead of divider lines), not a disabled-looking input. The value element keeps the field's DOM id
 * and data-field-id, which renderEntityDataToForm() fills in later.
 */
function renderReadOnlyField(field, addTo) {
    const fragment = createFieldFragment(field, addTo);
    const fieldDomId = getFieldDomId(field);
    const formContainer = document.createElement(HTML_TAG.DIV);
    formContainer.id = `${fieldDomId}${SUFFIX.CONTAINER}`;
    formContainer.classList.add('lab-view-field', 'py-1');
    fragment.appendChild(formContainer);

    if (field.label) {
        const label = document.createElement(HTML_TAG.DIV);
        label.id = `${fieldDomId}${SUFFIX.LABEL}`;
        label.classList.add('lab-view-label', 'small', 'text-body-secondary', 'mb-1');
        label.textContent = field.label;
        formContainer.appendChild(label);
    }

    if (field.type === 'image') {
        renderReadOnlyImage(field, formContainer, fieldDomId);
        createHelperText(field, fragment);
        return;
    }

    const valueDiv = document.createElement(HTML_TAG.DIV);
    valueDiv.id = fieldDomId;
    valueDiv.dataset.fieldId = field.id;
    valueDiv.classList.add('lab-view-value', 'fw-medium', 'text-break');
    if (field.display === 'badge' || field.display === 'status') {
        valueDiv.dataset.display = field.display;
    }
    setReadOnlyValue(valueDiv, field, getReadOnlyFieldDisplayValue(field), field.value);
    formContainer.appendChild(valueDiv);

    appendFieldActions(field, formContainer);
    createHelperText(field, fragment);
}

/**
 * Write a view-mode value.
 *   "display": "status" -> the same badge as <x-userinterface::status>:
 *                          `badge text-bg-{value}` (colours in bootstrap-override.css),
 *                          labelled with the option label.
 *   "display": "badge"  -> each value (or list item) as a neutral badge, e.g. roles.
 */
function setReadOnlyValue(valueDiv, field, text, rawValue) {
    const display = valueDiv.dataset.display;

    if (display === 'status' && text !== '—') {
        // Same class contract as the Blade status/badge components.
        const variant = String(rawValue ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'secondary';
        const badge = document.createElement('span');
        badge.className = `badge text-bg-${variant}`;
        badge.textContent = text;
        valueDiv.textContent = '';
        valueDiv.appendChild(badge);
        return;
    }

    if (display !== 'badge' || text === '—') {
        valueDiv.textContent = text;
        return;
    }

    valueDiv.textContent = '';
    String(text).split(', ').filter(Boolean).forEach(item => {
        const badge = document.createElement('span');
        badge.className = 'badge text-bg-light border me-1';
        badge.textContent = item;
        valueDiv.appendChild(badge);
    });
}

/**
 * "type": "image" in view mode: the picture (value = URL), square by default.
 * "actions" on the field (see appendFieldActions) open other forms, e.g.
 * "Change picture" -> the upload form in a modal.
 */
function renderReadOnlyImage(field, container, fieldDomId) {
    const wrapper = document.createElement(HTML_TAG.DIV);
    wrapper.className = 'position-relative d-inline-block w-100';
    wrapper.style.maxWidth = field.maxWidth || '240px';

    const img = document.createElement('img');
    img.id = fieldDomId;
    img.dataset.fieldId = field.id;
    img.alt = field.label || '';
    img.className = 'img-thumbnail rounded w-100';
    img.style.aspectRatio = field.aspectRatio || '1 / 1';
    img.style.objectFit = 'cover';
    if (field.value) {
        img.src = field.value;
    }
    wrapper.appendChild(img);
    container.appendChild(wrapper);

    appendFieldActions(field, wrapper, true);
}

/**
 * Field-level actions in view mode:
 *   "actions": [{"label": "Change picture", "icon": "fas fa-camera", "form": "user-profile-picture", "title": "..."}]
 * Each opens that form schema in a modal (showModal({formId})). On an image
 * they sit in a camera menu over the picture; otherwise as small links.
 */
function appendFieldActions(field, container, overlay = false) {
    const actions = Array.isArray(field.actions) ? field.actions.filter(a => a?.form) : [];
    if (actions.length === 0 || typeof showModal !== 'function') {
        return;
    }

    const open = action => showModal({
        formId: action.form,
        title: action.title || action.label || '',
        submitLabel: action.submitLabel || 'Save',
    });

    if (!overlay) {
        const bar = document.createElement(HTML_TAG.DIV);
        bar.className = 'd-flex gap-3 mt-1';
        actions.forEach(action => {
            const link = document.createElement(HTML_TAG.BUTTON);
            link.type = 'button';
            link.className = `btn btn-link btn-sm p-0 text-decoration-none ${action.danger ? 'text-danger' : ''}`;
            link.innerHTML = `${action.icon ? `<i class="${action.icon} me-1"></i>` : ''}`;
            link.append(document.createTextNode(action.label || ''));
            link.addEventListener('click', () => open(action));
            bar.appendChild(link);
        });
        container.appendChild(bar);
        return;
    }

    const menu = document.createElement(HTML_TAG.DIV);
    menu.className = 'dropdown position-absolute bottom-0 end-0 mb-2 me-2';

    const toggle = document.createElement(HTML_TAG.BUTTON);
    toggle.type = 'button';
    toggle.className = 'btn btn-secondary btn-sm rounded';
    toggle.dataset.bsToggle = 'dropdown';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.title = field.actionsLabel || 'Change';
    toggle.innerHTML = '<i class="fas fa-fw fa-camera"></i>';
    menu.appendChild(toggle);

    const list = document.createElement(HTML_TAG.DIV);
    list.className = 'dropdown-menu shadow';
    actions.forEach(action => {
        const item = document.createElement(HTML_TAG.BUTTON);
        item.type = 'button';
        item.className = `dropdown-item ${action.danger ? 'text-danger' : ''}`;
        item.dataset.formAction = action.form;
        item.innerHTML = action.icon ? `<i class="${action.icon} fa-fw me-1"></i>` : '';
        item.append(document.createTextNode(action.label || ''));
        item.addEventListener('click', () => open(action));
        list.appendChild(item);
    });
    menu.appendChild(list);
    container.appendChild(menu);
}

function getReadOnlyFieldDisplayValue(field) {
    const value = field.value;

    if (Array.isArray(value)) {
        // Several picked options (checkboxes): their labels.
        const options = Array.isArray(field.options) ? field.options : [];
        const labels = value.map(item => {
            const option = options.find(opt => String(opt?.value ?? '') === String(item ?? ''));
            return option ? (option.label || option.text || item) : item;
        });
        return labels.length > 0 ? labels.join(', ') : '—';
    }

    if (field.type === INPUT_TYPE.CHECKBOX && !Array.isArray(field.options)) {
        return value ? 'Yes' : 'No';
    }

    // Select/radio: show the option's label, not its stored value.
    if (Array.isArray(field.options) && field.options.length > 0) {
        const option = field.options.find(opt => String(opt?.value ?? '') === String(value ?? ''));
        if (option && (option.label || option.text)) {
            return option.label || option.text;
        }
    }

    if (value === null || value === undefined || value === '') {
        return '—';
    }

    // A date or a date and time reads as one ("23 Jan 2027, 6:30 pm"), not as typed ("2027-01-23T18:30").
    if (field.type === 'datetime-local' || field.type === 'date') {
        const text = String(value);
        const date = new Date(field.type === 'date' ? `${text.slice(0, 10)}T00:00` : text);
        if (/^\d{4}-\d{2}-\d{2}/.test(text) && !Number.isNaN(date.getTime())) {
            return field.type === 'date'
                ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
                : date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        }
    }

    return value;
}


/**
 * A select option's "fill": {"<field id>": value, …}: picking it fills those
 * fields in (a repeater gets those rows). When they already hold something,
 * the person is asked first.
 */
function applyOptionFill(select, field) {
    const option = (field.options || []).find(opt => String(opt?.value ?? '') === String(select.value));
    const form = select.closest('form');
    if (!option?.fill || typeof option.fill !== 'object' || !form) {
        return;
    }
    const fields = Array.isArray(form.__formMeta?.fields) ? form.__formMeta.fields : [];
    const targets = Object.keys(option.fill).map(id => fields.find(f => f?.id === id)).filter(Boolean);
    const isRepeater = target => typeof isRepeaterField === 'function' && isRepeaterField(target);
    const controlOf = target => form.querySelector(`[name="${CSS.escape(target.id)}"]`);
    const hasInput = targets.some(target => (isRepeater(target)
        ? repeaterHasInput(form, target)
        : String(controlOf(target)?.value || '').trim() !== ''));
    if (hasInput && !window.confirm(`Replace what you have filled in with "${option.label || option.value}"?`)) {
        return;
    }
    targets.forEach(target => {
        const value = option.fill[target.id];
        if (isRepeater(target)) {
            setRepeaterRows(form, target, value);
            return;
        }
        const control = controlOf(target);
        if (control) {
            control.value = value ?? '';
            control.dispatchEvent(new Event('change', { bubbles: true }));
        }
    });
}

function addFieldSize(field, elementToSize) {
    let sizeClasses = [];
    const resolvedSize = field._resolvedSize ?? field.size ?? field.gridSize;

    if (typeof resolvedSize === 'number') {
        if (resolvedSize >= 1 && resolvedSize <= 12) {
            sizeClasses.push(`col-${resolvedSize}`);
        }
    } else if (resolvedSize && resolvedSize.constructor?.name === 'Object') {
        Object.keys(resolvedSize).forEach((sizeKey) => {
            const value = resolvedSize[sizeKey];
            if (value < 1 || value > 12) {
                return;
            }

            if (sizeKey === 'xs') {
                sizeClasses.push(`col-${value}`);
                return;
            }

            if (['sm', 'md', 'lg', 'xl', 'xxl'].includes(sizeKey)) {
                sizeClasses.push(`col-${sizeKey}-${value}`);
            }
        });
    }

    if (sizeClasses.length === 0) {
        sizeClasses.push('col-12');
    }

    elementToSize.classList.add(...sizeClasses);
}

function resolveFieldSizeConfig(field = {}, formMeta = {}) {
    const fieldSize = getUsableSizeConfig(field.size);
    if (fieldSize !== null) {
        return fieldSize;
    }

    const gridSize = getUsableSizeConfig(field.gridSize);
    if (gridSize !== null) {
        return gridSize;
    }

    const formDefault = formMeta.defaultFieldSize
        || formMeta.default_field_size
        || formMeta.fieldDefaultSize
        || formMeta.field_default_size;

    // "auto": responsive by field type (see autoFieldSize).
    if (formDefault === 'auto') {
        return autoFieldSize(field);
    }

    const formDefaultSize = getUsableSizeConfig(formDefault);

    return formDefaultSize || CONSTANT.DEFAULT_FORM_FIELD_SIZE;
}

/**
 * "defaultFieldSize": "auto": one column on phones; from md up, short inputs
 * sit two per row and wide content (textarea, file, image, option groups)
 * keeps the full width. Mirrors the server-rendered skeleton in
 * components/form.blade.php.
 */
function autoFieldSize(field = {}) {
    const wide = ['textarea', 'file', 'image', 'radio', 'json', 'editor', 'richtext', 'repeater'].includes(field.type)
        || (field.type === 'checkbox' && Array.isArray(field.options))
        || Boolean(field.optionsFrom?.url && field.type === 'checkbox');

    return wide ? { xs: 12 } : { xs: 12, md: 6 };
}

function resolveSpacerSizeConfig(field = {}) {
    const spacerSize = getUsableSizeConfig(field.size ?? field.gridSize);
    if (spacerSize !== null) {
        return spacerSize;
    }

    return CONSTANT.DEFAULT_FORM_SPACER_SIZE;
}

function getUsableSizeConfig(sizeConfig) {
    if (typeof sizeConfig === 'number') {
        return sizeConfig;
    }

    if (!sizeConfig || sizeConfig.constructor?.name !== 'Object') {
        return null;
    }

    return Object.keys(sizeConfig).length > 0 ? sizeConfig : null;
}




function createFieldFragment(field, addTo, addClass = null) {
    const fragment = document.createElement(HTML_TAG.DIV);
    fragment.id = `${getFieldDomId(field)}${SUFFIX.FIELD}`;
    addFieldSize(field, fragment);
    // No per-field margin — the row's own g-1 gap (setupFormBlock) is now
    // the single source of spacing between fields, so it stays consistent
    // regardless of a field's own content height.

    // optional extra class (for things like 'form-check-group')
    if (addClass) {
        if (Array.isArray(addClass)) {
            fragment.classList.add(...addClass);
        } else {
            fragment.classList.add(addClass);
        }
    }

    addTo.appendChild(fragment);
    return fragment;
}


function createHelperText(field, container) {
    if (field.helpertext || field.helperText) {
        const helperText = field.helpertext || field.helperText;
        const helper = document.createElement(HTML_TAG.DIV);
        helper.classList.add(STYLE_CLASS.FORM_TEXT, STYLE_CLASS.SMALL, STYLE_CLASS.TEXT_MUTED);
        helper.style.fontSize = STYLE_CLASS.HELPER_TEXT_FONT_SIZE;
        helper.style.display = 'block';
        helper.classList.add('lab-form-help');
        helper.id = `${getFieldDomId(field)}${SUFFIX.HELP}`;
        helper.textContent = helperText;
        helper.title = helperText;
        container.appendChild(helper);
    }
}



/**
 * Creates a form container with label and handles floating label layout.
 * 
 * @param {Object} field - Field schema containing id, label, placeholder, etc.
 * @param {boolean} useFloatingLabel - Whether form uses floating label layout.
 * @param {string} inputTag - The tag name of the input element (e.g. "input", "textarea").
 * @returns {Object} { container, inputElement }
 */
function createFormFieldContainer(field, useFloatingLabel, inputTag = HTML_TAG.INPUT) {
    const formContainer = document.createElement(HTML_TAG.DIV);
    const fieldDomId = getFieldDomId(field);
    formContainer.id = `${fieldDomId}${SUFFIX.CONTAINER}`;

    // ✅ Add structure classes
    if (useFloatingLabel) {
        formContainer.classList.add(STYLE_CLASS.FORM_FLOATING);
    }
    

    // ✅ Create label (for both structures)
    const label = document.createElement(HTML_TAG.LABEL);
    label.id = `${fieldDomId}${SUFFIX.LABEL}`;
    label.setAttribute(ATTR_CONS.FOR, fieldDomId);
    label.classList.add(STYLE_CLASS.FORM_LABEL);
    label.textContent = field.label;
    if (field.required) markLabelRequired(label);

    // ✅ Create input or textarea
    const inputElement = document.createElement(inputTag);
    inputElement.id = fieldDomId;
    inputElement.name = field.id;
    inputElement.classList.add(STYLE_CLASS.FORM_CONTROL);

    // ✅ Placeholder logic
    if (useFloatingLabel) {
        inputElement.setAttribute(ATTR_CONS.PLACEHOLDER, field.placeholder || field.label);
    } else if (field.placeholder) {
        inputElement.setAttribute(ATTR_CONS.PLACEHOLDER, field.placeholder);
    }

    // ✅ Structure order
    if (useFloatingLabel) {
        formContainer.append(inputElement,label);
    } else {
        formContainer.append(label,inputElement);
    }

    return { formContainer, inputElement };
}



/**
 * Appends optional field info and feedback to the form container.
 *
 * @param {Object} field - Field schema object
 * @param {HTMLElement} formContainer - The container element (e.g., div.form-floating)
 */
function appendFieldInfoAndFeedback(field, formContainer) {
    switch (true) {
        case field.info:
            addFieldHelpInfo(field, formContainer);
            break;
        case field.feedback:
            addFieldFeedback(field.feedback, formContainer);
            break;
        default:
            break;
    }
}


// ✅ Create <label> element
function createLabel(text, forId = null, classList = [], required = false) {
    const label = document.createElement(HTML_TAG.LABEL);
    label.textContent = text;
    if (forId) label.setAttribute(ATTR_CONS.FOR, forId);
    if (classList.length) label.classList.add(...classList);
    if (required) markLabelRequired(label);
    return label;
}

/** A red "*" after a required field's label (screen readers hear "required" from the input itself). */
function markLabelRequired(label) {
    if (!label || label.querySelector('.ui-required-mark')) {
        return;
    }
    const star = document.createElement('span');
    star.className = 'ui-required-mark text-danger ms-1';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '*';
    label.appendChild(star);
}


// A radio option drawn as a button ("display": "buttons"): the input stays a real
// radio (hidden, Bootstrap's btn-check), so values, showWhen and validation work as usual.
function createOptionButton(field, opt) {
    const wrap = document.createElement(HTML_TAG.DIV);
    wrap.className = 'ui-radio-button';

    const input = document.createElement(HTML_TAG.INPUT);
    input.type = INPUT_TYPE.RADIO;
    input.id = `${getFieldDomId(field)}-${opt.value}`;
    input.name = field.id;
    input.value = opt.value;
    input.autocomplete = 'off';
    input.className = 'btn-check';
    if (field.value !== null && field.value !== undefined && String(field.value) === String(opt.value)) {
        input.checked = true;
    }
    if (field.required) {
        input.required = true;
    }
    // As the other options: {"disabled": true} can't be chosen, {"hint": "…"} is a line under it.
    if (opt.disabled === true) {
        input.disabled = true;
        input.checked = false;
    }

    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.className = 'btn btn-outline-primary position-relative' + (opt.highlight ? ' ui-radio-button-highlight' : '');
    label.textContent = opt.label || opt.text || String(opt.value);
    if (opt.badge) {
        const badge = document.createElement('span');
        badge.className = 'position-absolute top-0 start-50 translate-middle badge rounded-pill text-bg-warning ui-radio-button-badge';
        badge.textContent = opt.badge;
        label.appendChild(badge);
    }

    wrap.append(input, label);
    if (opt.hint) {
        const hint = document.createElement('div');
        hint.className = 'form-text mt-0 text-center';
        hint.textContent = String(opt.hint);
        wrap.appendChild(hint);
    }
    return wrap;
}

// A "clear": true option of a buttons radio ("No thanks"): un-picks the choice, then tells the
// form (change event), so showWhen fields hide and listeners (e.g. a live total) update.
function createClearButton(row, opt) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-link text-decoration-none text-muted px-2 ui-radio-button-clear d-none';
    button.textContent = opt.label || opt.text || 'Clear';
    button.addEventListener('click', () => {
        const radios = [...row.querySelectorAll('input[type="radio"]')];
        radios.forEach(el => { el.checked = false; });
        (radios[0] || row).dispatchEvent(new Event('change', { bubbles: true }));
    });
    return button;
}

/**
 * "searchable": true on a group of checkboxes: a search box over the options (their label and hint),
 * which scroll in a box of their own, and how many are ticked. What is ticked stays ticked while the
 * search hides it. Nothing typed in the search box is part of the form.
 */
function addSearchableOptions(field, options, addTo) {
    const bar = document.createElement('div');
    bar.className = 'd-flex align-items-center gap-2 mb-1';
    const search = document.createElement('input');
    search.type = 'search';
    search.id = `${getFieldDomId(field)}-search`;
    search.className = 'form-control form-control-sm';
    search.autocomplete = 'off';
    search.setAttribute('placeholder', 'Search');
    search.setAttribute('aria-label', `Search: ${field.label || field.id}`);
    const count = document.createElement('span');
    count.className = 'small text-body-secondary text-nowrap';
    count.setAttribute('aria-live', 'polite');
    bar.append(search, count);

    options.className = 'border rounded p-2';
    options.style.maxHeight = '15rem';
    options.style.overflowY = 'auto';
    const nothing = document.createElement('p');
    nothing.className = 'small text-body-secondary mb-0 d-none';
    nothing.textContent = 'Nothing found.';
    const all = [...options.children];
    options.appendChild(nothing);

    const showCount = () => {
        count.textContent = `${all.filter((option) => option.querySelector('input')?.checked).length} of ${all.length} chosen`;
    };
    const find = () => {
        const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
        let found = 0;
        all.forEach((option) => {
            const text = option.textContent.toLowerCase();
            const hit = words.every((word) => text.includes(word));
            option.classList.toggle('d-none', !hit);
            if (hit) found += 1;
        });
        nothing.classList.toggle('d-none', found > 0);
    };
    search.addEventListener('input', (event) => {
        event.stopPropagation();
        find();
    });
    search.addEventListener('change', (event) => event.stopPropagation());
    // Enter searches; it doesn't send the form.
    search.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') event.preventDefault();
    });
    options.addEventListener('change', showCount);

    find();
    showCount();
    addTo.append(bar, options);
}

// ✅ Create radio/checkbox option div
function createOptionInput(field, opt, type) {
    const div = document.createElement(HTML_TAG.DIV);
    div.classList.add(STYLE_CLASS.FORM_CHECK);

    const input = document.createElement(HTML_TAG.INPUT);
    const fieldDomId = getFieldDomId(field);
    input.type = type;
    input.id = `${fieldDomId}-${opt.value}`;
    input.name = type === INPUT_TYPE.CHECKBOX ? field.id + "[]" : field.id;
    input.value = opt.value;
    input.classList.add(STYLE_CLASS.FORM_CHECK_INPUT);

    // Compared as text: a saved 1 matches the option "1".
    const sameValue = (a, b) => a !== null && a !== undefined && String(a) === String(b);
    const isSingleCheckbox = type === INPUT_TYPE.CHECKBOX && !Array.isArray(field.options) && !field.optionsFrom;
    if (type === INPUT_TYPE.RADIO && sameValue(field.value, opt.value)) {
        input.checked = true;
    } else if (isSingleCheckbox) {
        // A single checkbox (e.g. "Registration open"): ticked when its saved value is true.
        // It was left unticked in edit mode, so saving the form switched the setting off.
        input.checked = field.value === true || field.value === 1 || field.value === '1' || field.value === 'true' || field.value === 'on';
    } else if (type === INPUT_TYPE.CHECKBOX && Array.isArray(field.value) && field.value.some(v => sameValue(v, opt.value))) {
        input.checked = true;
    }

    // A single checkbox (e.g. "I agree to the terms") is the field itself: its label carries the "*".
    const single = type === INPUT_TYPE.CHECKBOX && !Array.isArray(field.options) && !field.optionsFrom;
    // A required radio group: one of its options must be chosen (the browser checks the group).
    if ((single || type === INPUT_TYPE.RADIO) && field.required) {
        input.required = true;
    }
    // An option that can't be chosen yet (e.g. a feature not built): {"disabled": true}.
    if (opt.disabled === true) {
        input.disabled = true;
        div.classList.add('opacity-75');
    }
    const label = createLabel(opt.label || opt.text, input.id, [STYLE_CLASS.FORM_CHECK_LABEL], single && Boolean(field.required));
    // A small pill after the option's label: {"badge": "Recommended"}.
    if (opt.badge) {
        const badge = document.createElement('span');
        badge.className = 'badge rounded-pill text-bg-success bg-opacity-75 ms-1 fw-semibold lab-option-badge';
        badge.textContent = String(opt.badge);
        label.appendChild(badge);
    }
    div.append(input, label);
    // A line under the option: {"hint": "Days, sessions, rooms"}.
    if (opt.hint) {
        const hint = document.createElement('div');
        hint.className = 'form-text mt-0';
        hint.textContent = String(opt.hint);
        div.appendChild(hint);
    }

    // "links": [{"label": "Terms", "url": "/terms-conditions"}, …] after a single
    // checkbox's label (e.g. the pages someone agrees to); they open in a new tab.
    if (single && Array.isArray(field.links) && field.links.length) {
        const links = document.createElement('div');
        links.className = 'small ms-1 mt-1 d-flex flex-wrap gap-2';
        field.links.forEach(link => {
            const url = String(link?.url || '');
            if (!/^(https?:\/\/|\/)/i.test(url)) {
                return;
            }
            const a = document.createElement('a');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = link.label || url;
            links.appendChild(a);
        });
        div.appendChild(links);
    }
    return div;
}


function createSelectInput(field) {
    const select = document.createElement(HTML_TAG.SELECT);
    select.id = getFieldDomId(field);
    select.name = field.id;
    select.classList.add(STYLE_CLASS.FORM_SELECT);

    if (Array.isArray(field.options)) {
        field.options.forEach(opt => {
            const option = document.createElement(HTML_TAG.OPTION);
            option.value = opt.value;
            option.textContent = opt.label || opt.text || '';
            if (field.value && field.value === opt.value) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    return select;
}



function appendBackendError(field, container, input = null) {
    if (window.formErrors && window.formErrors[field.id]) {
        const errorMsg = window.formErrors[field.id][0]; // first error

        // ✅ If single input provided — mark it invalid
        if (input) {
            input.classList.add('is-invalid');
        } else {
            // ✅ Else mark all form controls inside container invalid
            container.querySelectorAll('input, select, textarea').forEach(el => {
                el.classList.add('is-invalid');
            });
        }

        // ✅ Create error div
        const errorDiv = document.createElement("div");
        errorDiv.classList.add("invalid-feedback");

        // For grouped fields (radio/checkbox), force visibility
        if (
            field.type === INPUT_TYPE.RADIO ||
            field.type === INPUT_TYPE.CHECKBOX
        ) {
            errorDiv.classList.add("d-block");
        }

        errorDiv.id = `${getFieldDomId(field)}-error`;
        errorDiv.textContent = errorMsg;
        container.appendChild(errorDiv);
    }
}

function buildFieldDomId(formMeta, field, index) {
    const formId = formMeta?.id || 'form';
    const fallbackFieldId = field?.type === INPUT_TYPE.SPACER
        ? `${CONSTANT.FORM_LAYOUT_SPACER_TYPE}-${index + 1}`
        : 'field';
    const fieldId = field?.id || fallbackFieldId;
    return `${sanitizeDomIdSegment(formId)}-${sanitizeDomIdSegment(fieldId)}-${index + 1}`;
}

function getFieldDomId(field) {
    return field?._domId || field?.id;
}

/**
 * One persistent message slot per field, shared by both the live-typing
 * hints (input-field-validation.js) and submit-time/backend errors
 * (appendDynamicFormFieldError in form.js). Created once — normally here,
 * during initial field rendering, so its space is reserved before any
 * message ever appears — and reused after that. Showing or clearing a
 * message only ever toggles visibility/text on this same element, never
 * adds/removes nodes, so the field's height never shifts.
 *
 * A long message wraps onto more lines (it often says what to do next, so it
 * must be read in full): only then does the field grow.
 */
function getOrCreateFieldMessageSlot(fieldDomId, fallbackContainer) {
    if (!fieldDomId) {
        return null;
    }

    const slotId = `${fieldDomId}-message-slot`;
    let slot = document.getElementById(slotId);
    if (slot) {
        return slot;
    }

    const fieldWrapper = document.getElementById(fieldDomId + SUFFIX.FIELD) || fallbackContainer;
    if (!fieldWrapper) {
        return null;
    }

    slot = document.createElement(HTML_TAG.DIV);
    slot.id = slotId;
    // A long message wraps (not cut off): it says what to do.
    slot.classList.add(STYLE_CLASS.INVALID_FEEDBACK, STYLE_CLASS.SMALL, 'd-block');
    slot.style.fontSize = STYLE_CLASS.HELPER_TEXT_FONT_SIZE;
    // line-height is pinned explicitly, not left to inherit Bootstrap's
    // body default (1.5) — an empty block-level element still gets a line
    // box sized by its line-height even with no text, so an inherited 1.5
    // line-height was reserving noticeably more space than the min-height
    // alone suggested.
    slot.style.lineHeight = '0.9rem';
    slot.style.minHeight = '0.9rem';
    slot.style.visibility = 'hidden';
    fieldWrapper.appendChild(slot);

    return slot;
}

/**
 * Show or clear a field's message through its shared slot. Passing an empty
 * message hides the slot (visibility, not display — the reserved space
 * stays) without removing it.
 */
function setFieldMessage(fieldDomId, message, fallbackContainer) {
    const slot = getOrCreateFieldMessageSlot(fieldDomId, fallbackContainer);
    if (!slot) {
        return false;
    }

    if (!message) {
        slot.textContent = '';
        slot.removeAttribute('title');
        slot.style.visibility = 'hidden';
        return true;
    }

    slot.textContent = message;
    slot.title = message;
    slot.style.visibility = 'visible';
    return true;
}

function sanitizeDomIdSegment(value) {
    return String(value)
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'field';
}

/**
 * Fetch entity data from Laravel API with Sanctum token
 */
async function getfetchEntityData(entity,entityUId) {
    try {
        if (!entity || !entityUId) {
            return { success: false, error: 'Missing entity or entity UID' };
        }

        const showUrl = entityRecordUrl('show', entity, entityUId);

        if (typeof apiClient !== 'undefined' && apiClient) {
            return await apiClient.get(showUrl);
        }

        const res = await fetch(showUrl, {
            headers: {
                'Accept': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            credentials: 'same-origin',
        });
        
        if (res.status === 401) {
            handleUnauthorized();
            return { success: false, error: 'Authentication required' };
        }
        
        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        return await res.json();
    } catch (err) {
        console.error("🔥 Entity data fetch failed:", err);
        return { success: false, error: err.message };
    }
}

function resolveFieldValue(fieldId, formData, entityData) {
    if (formData && Object.prototype.hasOwnProperty.call(formData, fieldId)) {
        return formData[fieldId];
    }

    if (!entityData) {
        return "";
    }

    if (Object.prototype.hasOwnProperty.call(entityData, fieldId)) {
        return entityData[fieldId] ?? "";
    }

    const metaEntries = Array.isArray(entityData.meta) ? entityData.meta : [];
    const metaItem = metaEntries.find((item) => item?.meta_key === fieldId);

    return metaItem ? (metaItem.meta_value ?? "") : "";
}

/**
 * 
 * Render fetched entity data into form fields 
 */
async function renderEntityDataToForm(formSelector, entityResponse) {
    const form = typeof formSelector === 'string'
        ? document.querySelector(formSelector)
        : formSelector;
    const entityData = entityResponse || null;

    if (!form || !entityData) return;

    for (const [key, value] of Object.entries(entityData)) {
        const escapedKey = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(key)
            : String(key).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const field = form.querySelector(`#${escapedKey}, [name="${escapedKey}"]`);
        const readOnlyField = form.querySelector(`[data-field-id="${escapedKey}"]`);

        if (field) {
            if (field.type === 'checkbox') {
                field.checked = Boolean(Number(value)) || value === true || value === '1';
            } else {
                field.value = value ?? "";
            }
        }

        if (readOnlyField) {
            if (readOnlyField.tagName === 'IMG') {
                if (value) readOnlyField.src = value;
            } else {
                setReadOnlyValue(readOnlyField, null, readOnlyDisplayText(form, key, value), value);
            }
        }
    }

    const metaEntries = Array.isArray(entityData.meta) ? entityData.meta : [];
    metaEntries.forEach((item) => {
        const metaKey = item?.meta_key;
        if (!metaKey) {
            return;
        }

        const metaValue = item?.meta_value ?? "";
        const escapedKey = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(metaKey)
            : String(metaKey).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const field = form.querySelector(`#${escapedKey}, [name="${escapedKey}"]`);
        const readOnlyField = form.querySelector(`[data-field-id="${escapedKey}"]`);

        if (field) {
            field.value = metaValue;
        }

        if (readOnlyField) {
            readOnlyField.textContent = readOnlyDisplayText(form, metaKey, metaValue);
        }
    });
}

/**
 * View-mode text for a value, using the field's schema when known (so a
 * select shows its option label and empty values show "—"), the same as
 * renderReadOnlyField() does on first render.
 */
function readOnlyDisplayText(form, fieldId, value) {
    const fieldDef = (form.__formMeta?.fields || []).find(f => f?.id === fieldId);

    return String(getReadOnlyFieldDisplayValue({ ...(fieldDef || {}), value }));
}

/**
 * A field with no value (no record value, nothing from the page) starts at its
 * schema "default" while filling in (create / edit), e.g. Where: In person.
 */
function withFieldDefault(field, value, formMeta) {
    const empty = value === undefined || value === null || value === '';
    if (!empty || field?.default === undefined || formMeta?.formMode === 'view') {
        return value;
    }

    return field.default;
}
