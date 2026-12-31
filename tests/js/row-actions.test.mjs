/** Quick buttons in a list's rows (table schema "row_actions"). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

const schema = {
    entity: 'comments',
    row_actions: [
        { label: 'Show', icon: 'fas fa-eye', class: 'btn-outline-success', method: 'PUT', url: '/comments/{uid}', data: { state: 'shown' }, when: { state: ['waiting', 'hidden'] } },
        { label: '<b>Hide</b>', method: 'PUT', url: '/comments/{uid}', data: { state: 'hidden' }, when: { state: ['waiting', 'shown'] } },
    ],
};

/** A list with one comment that waits, and what the server answers. */
function open(answer) {
    const did = [];
    const context = createContext({
        console: { ...console, error() {} },
        window: { showSnackbar: (message, type) => did.push([type, message]) },
        document: { addEventListener() {} },
        CustomEvent: class { constructor(type, options) { Object.assign(this, { type }, options); } },
        apiClient: { async put(url, data) { did.push([url, data.state]); return answer(); } },
        resolveDynamicFormMessage: (result, fallback) => result?.message || fallback,
        entityCaches: new Map([['comments', { updateRowByUid: (uid, row) => did.push(['cache', uid, row.state]) }]]),
    });
    for (const file of ['table-constants', 'table-renderers', 'table-record-sections', 'table-row-actions']) {
        runInContext(readFileSync(new URL(`../../public/js/table/${file}.js`, import.meta.url), 'utf8'), context);
    }
    let rows = [{ uid: 'c-1', text: 'Great food', state: 'waiting' }];
    const list = { __viewManager: { schema }, closest: () => null, dispatchEvent: (event) => did.push([event.type, event.detail.before.state, event.detail.after.state]) };
    // As DataTables: a row is its place in the list, and reading a place that is gone throws.
    const place = (index) => ({
        any: () => index >= 0,
        node: () => line,
        data(next) {
            if (index < 0 || index >= rows.length) {
                throw new TypeError("Cannot read properties of undefined (reading '_aData')");
            }

            return next ? (rows[index] = next) : rows[index];
        },
    });
    context.$ = () => ({ DataTable: () => ({ row: (which) => place(typeof which === 'function' ? rows.findIndex((row, index) => which(index, row)) : 0) }) });
    const button = { dataset: { rowAction: '0' }, disabled: false, closest: (what) => (what === 'table' ? list : line) };
    const line = { querySelectorAll: () => [button], classList: { contains: () => false } };

    return { context, button, did, row: () => rows[0], rows: () => rows, turnTo: (...next) => { rows = next; } };
}

test('a row has the buttons its values allow, their words as text', () => {
    const { context } = open();
    const labels = (row) => [...context.renderRowActions(schema, row).matchAll(/data-row-action="(\d)"/g)].map((m) => m[1]);
    assert.deepEqual(labels({ uid: 'a', state: 'waiting' }), ['0', '1']);
    assert.deepEqual(labels({ uid: 'a', state: 'shown' }), ['1']);
    assert.deepEqual(labels({ uid: 'a', state: 'other' }), []);
    assert.ok(!context.renderRowActions(schema, { uid: 'a', state: 'shown' }).includes('<b>'));
    assert.equal(context.renderRowActions({}, { uid: 'a' }), '');
});

test('one press saves and the row has the new values', async () => {
    const { context, button, did, row } = open(() => ({ success: true, message: 'On the screen.', data: { uid: 'c-1', state: 'shown' } }));
    await context.runRowAction(button);
    assert.deepEqual({ ...row() }, { uid: 'c-1', text: 'Great food', state: 'shown' });
    assert.deepEqual(did, [['/comments/c-1', 'shown'], ['cache', 'c-1', 'shown'], ['success', 'On the screen.'], ['lab-table:row-action', 'waiting', 'shown']]);
});

test('an answer that comes after the list has turned to other records changes only its own, wherever it is', async () => {
    const other = { uid: 'c-9', text: 'Too loud', state: 'waiting' };
    const own = { uid: 'c-1', text: 'Great food', state: 'waiting' };
    for (const [next, after] of [
        [[other], [other]],
        [[], []],
        [[other, own], [other, { ...own, state: 'shown' }]],
    ]) {
        const page = open(() => { page.turnTo(...next); return { success: true, message: 'On the screen.', data: { uid: 'c-1', state: 'shown' } }; });
        await page.context.runRowAction(page.button);
        assert.deepEqual(page.rows().map((row) => ({ ...row })), after);
        // Said and told all the same.
        assert.ok(page.did.some((done) => done[0] === 'success'));
        assert.ok(page.did.some((done) => done[0] === 'lab-table:row-action'));
    }
});

test('refused, or no connection: the reason, the row as it was, and the button works again', async () => {
    for (const [answer, words] of [
        [() => ({ success: false, message: 'Not allowed.' }), 'Not allowed.'],
        [() => { throw new Error('offline'); }, 'That did not work. Please try again.'],
    ]) {
        const { context, button, did, row } = open(answer);
        await context.runRowAction(button);
        assert.equal(row().state, 'waiting');
        assert.equal(button.disabled, false);
        assert.deepEqual(did.slice(1), [['error', words]]);
    }
});
