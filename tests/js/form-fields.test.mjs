/** Run: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, El, page, settle } from './page.mjs';

test('Verify asks for the second code in the same box', async () => {
    const sent = [];
    const replies = [
        { message: 'First, to check it\'s you, we sent a code to a sign-in detail you have.', masked_identifier: 'r***@example.test', confirm_current: true, cooldown_seconds: 30 },
        { status: 'code_sent', message: 'Thanks, it\'s you. We sent a code to the new one.', masked_identifier: '+91 98***01', cooldown_seconds: 45 },
        { status: 'saved', message: 'Your mobile is verified.' },
    ];
    const { context, form } = page(['form/contact-field.js'], {
        UI_CONTACT_VERIFY: { status: '/status', code: '/code', verify: '/verify', merge: '/settings' },
        fetch: async (url, options) => {
            if (url === '/status') return answer({ email: 'rahul@example.test', email_verified: true, phone: null, phone_verified: false, phone_codes: true });
            sent.push([url, JSON.parse(options.body)]);
            return answer(replies.shift());
        },
    });
    const input = new El('input');
    input.value = '9800000001';
    form.append(input);
    context.attachContactField(input, { id: 'phone', type: 'tel', verify: 'self' }, null, form);
    await settle();
    const find = (name) => form.all().find((el) => el.classList.contains(name));
    const hidden = (el) => el.classList.contains('d-none');
    const [verify, step, tick, resend] = ['ui-contact-verify', 'ui-contact-step', 'ui-contact-tick', 'ui-contact-resend'].map(find);
    const code = find('ui-contact-code-row').children[0];
    const note = step.children[0];
    const type = async (value) => { code.value = value; code.fire('input'); await settle(); };

    verify.fire('click');
    await settle();
    assert.match(note.textContent, /^First, .*sent to r\*\*\*@example\.test/);

    // It's them: the box stays open and empty, for the code sent to the new mobile.
    await type('111111');
    assert.equal(hidden(step), false);
    assert.equal(code.value, '');
    assert.match(note.textContent, /new one\. Type it here \(sent to \+91 98\*\*\*01\)\.$/);
    assert.equal(resend.textContent, 'Send again in 45s');
    assert.equal(form.all().some((el) => el.textContent.includes('another account')), false);

    await type('222222');
    assert.deepEqual([hidden(step), hidden(tick), hidden(verify)], [true, false, true]);
    assert.deepEqual(sent.map(([url]) => url), ['/code', '/verify', '/verify']);
});
