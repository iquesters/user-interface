/**
 * A form's email or mobile box, two opt-in schema keys on the field (form-block-builder.js calls
 * attachContactField for them):
 *
 *   {"id": "phone_code", "type": "select", "options": [...]},
 *   {"id": "phone", "type": "tel", "codeField": "phone_code", "verify": "self"},
 *   {"id": "email", "type": "email", "verify": "self"}
 *
 * "codeField": the country code (a select field listed before it) sits in the same box, left of
 *   the number: [+91 ▾][98000 00000]. The list still says "India (+91)"; the box shows "+91".
 *   For any mobile, the person's own or someone else's (guests, an organisation's phone).
 *
 * "verify": "self": the box holds the signed-in person's OWN email or mobile. Theirs and verified
 *   (they signed in with it by code or Google, or verified it before): a green round tick.
 *   Anything else: a Verify button; a code goes to it (WhatsApp for a mobile, email for an email)
 *   and is typed under the box; right: the tick, and their account has it, verified, so every
 *   form prefills it next time. Changing a verified value takes the tick away and offers Verify.
 *   Adding one to an account that has another: first a code to that one (it's them), then the
 *   new one's own, typed in the same box.
 *   Another account's: says so, with a link to combine the accounts (Settings → Sign-in details).
 *   Never on other people's numbers (guests). It doesn't stop the form being sent.
 *
 * window.UI_CONTACT_VERIFY (layouts/common/js.blade.php) has the URLs: set when signed in and
 * the site offers it; else no Verify and no tick, the box works as before.
 */

let uiContactStatus = null; // Promise of {email, email_verified, phone_code, phone, phone_verified} | null

function uiContactConfig() {
    return window.UI_CONTACT_VERIFY || null;
}

function uiLoadContactStatus() {
    const conf = uiContactConfig();
    if (!conf?.status) return Promise.resolve(null);
    if (!uiContactStatus) {
        uiContactStatus = fetch(conf.status, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
    }
    return uiContactStatus;
}

/** After a code is right: every Verify box on the page sees the new state. */
function uiUpdateContactStatus(change) {
    uiContactStatus = uiLoadContactStatus().then((now) => ({ ...(now || {}), ...change }));
    uiContactStatus.then((now) => document.dispatchEvent(new CustomEvent('ui:contact-status', { detail: now })));
}

async function uiContactPost(url, body) {
    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': window.CSRF_TOKEN || document.querySelector('meta[name="csrf-token"]')?.content || '',
        },
        body: JSON.stringify({ ...body, inline: true }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const first = data?.errors ? Object.values(data.errors)[0] : null;
        throw new Error((Array.isArray(first) ? first[0] : first) || data?.message || 'Something went wrong. Please try again.');
    }
    return data;
}

/** "98000 00001" and "098000-00001" are the same number. */
function uiNationalDigits(value) {
    return String(value ?? '').replace(/\D+/g, '').replace(/^0+/, '');
}

function attachContactField(input, field, fragment, addTo) {
    let codeSelect = null;
    if (field.codeField) {
        codeSelect = uiJoinCountryCode(input, field, fragment, addTo);
    }
    if (field.verify === 'self' && uiContactConfig()) {
        uiAttachVerify(input, field, fragment, codeSelect);
    }
}

/** Puts the country code select inside the number's box; its own field is hidden. */
function uiJoinCountryCode(input, field, fragment, addTo) {
    const scope = addTo?.closest?.('form') || addTo || document;
    const select = scope.querySelector(`select[name="${CSS.escape(field.codeField)}"]`);
    // Floating labels put the label after the input: leave such forms as they are.
    if (!select || input.parentElement?.classList.contains('form-floating')) return select;

    const ownBox = select.closest(`[id$="${SUFFIX.FIELD}"]`);
    const group = uiInputGroup(input);
    const code = document.createElement('div');
    code.className = 'ui-contact-code';
    const shown = document.createElement('span');
    shown.className = 'form-select ui-contact-code-shown';
    shown.setAttribute('aria-hidden', 'true');
    const label = ownBox?.querySelector('label')?.textContent?.trim();
    select.setAttribute('aria-label', label || 'Country code');
    const sync = () => {
        shown.textContent = select.value || (select.options[select.selectedIndex]?.text ?? '');
    };
    select.addEventListener('change', sync);
    code.append(shown, select);
    group.prepend(code);
    sync();
    // A prefilled value is set later without a change event: keep the box in step.
    uiWatch(select, sync);
    if (ownBox) {
        ownBox.classList.add('d-none');
        ownBox.dataset.joinedTo = field.id;
    }
    return select;
}

/** The input inside an input-group (made once). */
function uiInputGroup(input) {
    if (input.parentElement?.classList.contains('input-group')) return input.parentElement;
    const group = document.createElement('div');
    group.className = 'input-group ui-contact-group';
    input.replaceWith(group);
    group.appendChild(input);
    return group;
}

/** Calls back when the value changes, also when set from code (a prefill). Stops once removed. */
function uiWatch(el, callback) {
    let last = el.value;
    el.addEventListener('input', () => { last = el.value; callback(); });
    el.addEventListener('change', () => { last = el.value; callback(); });
    let seen = false;
    const timer = setInterval(() => {
        // Built before the form is on the page: stop only once it was on the page and is gone.
        if (el.isConnected) {
            seen = true;
        } else if (seen) {
            clearInterval(timer);
            return;
        }
        if (el.value !== last) {
            last = el.value;
            callback();
        }
    }, 500);
}

function uiAttachVerify(input, field, fragment, codeSelect) {
    const isPhone = field.type === 'tel';
    const group = uiInputGroup(input);

    const tick = document.createElement('span');
    tick.className = 'input-group-text ui-contact-tick d-none';
    tick.title = 'Verified';
    tick.innerHTML = '<i class="fas fa-circle-check" aria-hidden="true"></i><span class="visually-hidden">Verified</span>';

    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'btn btn-outline-primary ui-contact-verify d-none';
    verifyBtn.textContent = 'Verify';
    group.append(tick, verifyBtn);

    // Under the box: the code step, then messages.
    const step = document.createElement('div');
    step.className = 'ui-contact-step d-none';
    const note = document.createElement('div');
    note.className = 'small text-body-secondary mb-1';
    const codeRow = document.createElement('div');
    codeRow.className = 'input-group input-group-sm ui-contact-code-row';
    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.inputMode = 'numeric';
    codeInput.autocomplete = 'one-time-code';
    codeInput.maxLength = 6;
    codeInput.placeholder = '6-digit code';
    codeInput.className = 'form-control';
    codeInput.setAttribute('aria-label', 'Code');
    // No name: not part of the form's data.
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'btn btn-primary';
    checkBtn.textContent = 'Check';
    const resendBtn = document.createElement('button');
    resendBtn.type = 'button';
    resendBtn.className = 'btn btn-link btn-sm px-0 ms-2 ui-contact-resend';
    resendBtn.textContent = 'Send again';
    codeRow.append(codeInput, checkBtn);
    step.append(note, codeRow, resendBtn);

    const message = document.createElement('div');
    message.className = 'small mt-1 d-none';
    message.setAttribute('role', 'status');

    const anchor = group.closest(`[id$="${SUFFIX.CONTAINER}"]`) || group;
    anchor.after(step, message);

    let status = null;
    let pendingFor = null; // the value a code was sent to
    let busy = false;

    const value = () => (isPhone ? input.value : input.value.trim());
    const identifier = () => (isPhone ? `${codeSelect?.value || ''}${uiNationalDigits(input.value)}` : input.value.trim().toLowerCase());

    const isVerified = () => {
        if (!status || !value()) return false;
        if (isPhone) {
            return Boolean(status.phone_verified)
                && (!codeSelect || (status.phone_code || '') === codeSelect.value)
                && uiNationalDigits(status.phone) === uiNationalDigits(input.value);
        }
        return Boolean(status.email_verified) && String(status.email || '').toLowerCase() === value().toLowerCase();
    };

    const say = (text, tone = 'secondary', link = null) => {
        message.className = `small mt-1 text-${tone}` + (text ? '' : ' d-none');
        message.textContent = text || '';
        if (link) {
            const a = document.createElement('a');
            a.href = link.href;
            a.target = '_blank';
            a.rel = 'noopener';
            a.className = 'ms-1';
            a.textContent = link.text;
            message.appendChild(a);
        }
    };

    const render = () => {
        const verified = isVerified();
        tick.classList.toggle('d-none', !verified);
        // Verify only when there's something to verify (a whole number or an email).
        const ready = isPhone ? uiNationalDigits(input.value).length >= 6 : /\S+@\S+\.\S+/.test(value());
        // A mobile's code goes by WhatsApp: none on this site (phone_codes false), no Verify.
        const canSend = Boolean(status) && (!isPhone || status.phone_codes !== false);
        verifyBtn.classList.toggle('d-none', verified || !ready || !canSend);
        input.classList.toggle('ui-contact-verified', verified);
        // Nothing after the box: its right corners round again.
        input.classList.toggle('ui-contact-alone', tick.classList.contains('d-none') && verifyBtn.classList.contains('d-none'));
        if (verified || (pendingFor && pendingFor !== identifier())) {
            step.classList.add('d-none');
            pendingFor = null;
        }
    };

    /** The box for a code just sent, saying where it went. */
    const askCode = (sent) => {
        note.textContent = `${sent.message || 'We sent you a code.'} Type it here${sent.masked_identifier ? ` (sent to ${sent.masked_identifier})` : ''}.`;
        step.classList.remove('d-none');
        codeInput.value = '';
        codeInput.focus();
        uiResendWait(resendBtn, Number(sent.cooldown_seconds) || 30);
    };

    const send = async () => {
        if (busy) return;
        busy = true;
        verifyBtn.disabled = resendBtn.disabled = true;
        say('');
        try {
            const body = isPhone
                ? { identifier: uiNationalDigits(input.value), country_dial_code: codeSelect?.value || null }
                : { identifier: value() };
            const sent = await uiContactPost(uiContactConfig().code, body);
            pendingFor = identifier();
            askCode(sent);
        } catch (error) {
            say(error.message, 'danger');
            resendBtn.disabled = false;
        } finally {
            busy = false;
            verifyBtn.disabled = false;
        }
    };

    const check = async () => {
        const code = codeInput.value.replace(/\D+/g, '');
        if (busy || code.length < 4) return;
        busy = true;
        checkBtn.disabled = true;
        say('');
        try {
            const result = await uiContactPost(uiContactConfig().verify, { code });
            if (result.status === 'saved') {
                step.classList.add('d-none');
                pendingFor = null;
                uiUpdateContactStatus(isPhone
                    ? { phone_code: codeSelect?.value || status?.phone_code || null, phone: input.value, phone_verified: true }
                    : { email: value(), email_verified: true });
                say(result.message || 'Verified.', 'success');
            } else if (result.status === 'code_sent') {
                // The first code showed it's them; now the one sent to the new email or mobile.
                askCode(result);
            } else {
                // Another account has it: combining is done in Settings → Sign-in details.
                step.classList.add('d-none');
                say(result.message || 'This belongs to another account.', 'warning', { href: uiContactConfig().merge, text: 'Open Sign-in details' });
            }
        } catch (error) {
            say(error.message, 'danger');
        } finally {
            busy = false;
            checkBtn.disabled = false;
        }
    };

    verifyBtn.addEventListener('click', send);
    resendBtn.addEventListener('click', send);
    checkBtn.addEventListener('click', check);
    codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.replace(/\D+/g, '').slice(0, 6);
        if (codeInput.value.length === 6) check();
    });
    // Enter in the code box checks it (and doesn't send the form).
    codeInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            check();
        }
    });

    uiWatch(input, () => { say(''); render(); });
    if (codeSelect) uiWatch(codeSelect, render);
    document.addEventListener('ui:contact-status', (event) => {
        status = event.detail;
        render();
    });
    uiLoadContactStatus().then((now) => {
        status = now;
        render();
    });
}

function uiResendWait(button, seconds) {
    let left = seconds;
    button.disabled = true;
    const tick = () => {
        if (left <= 0) {
            button.disabled = false;
            button.textContent = 'Send again';
            return;
        }
        button.textContent = `Send again in ${left}s`;
        left -= 1;
        setTimeout(tick, 1000);
    };
    tick();
}
