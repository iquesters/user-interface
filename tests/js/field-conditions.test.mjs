/** Which fields show: showWhen with one condition or several, and a choice left out when there is nothing to choose. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, El, page } from './page.mjs';

/** A page with the form's inputs and each field's column; says which fields show. */
function visible(fields, inputs, record = {}) {
    const { context, form } = page(['form/form.js'], {
        addEventListener() {}, removeEventListener() {}, requestAnimationFrame: (run) => run(),
    });
    form.__pageFormData = JSON.stringify(record);
    const controls = Object.fromEntries(Object.entries(inputs).map(([name, value]) => {
        const input = new El('input');
        Object.assign(input, { name, value });
        form.append(input);

        return [name, input];
    }));
    const columns = fields.map((field) => {
        const column = new El('div');
        Object.assign(column, { id: `${field.id}-field`, style: {} });
        form.append(column);
        field._domId = field.id;

        return column;
    });
    context.document.getElementById = (id) => columns.find((column) => column.id === id) ?? null;
    context.applyFieldVisibility(form, { fields });
    const shown = () => fields.filter((field, i) => columns[i].style.display !== 'none').map((field) => field.id);

    return { controls, shown };
}

const fields = () => [
    { id: 'tickets', showWhen: { field: 'booking', equals: ['own', ''] } },
    { id: 'food', showWhen: [{ field: 'where', equals: 'hall' }, { field: 'booking', equals: ['own', ''] }] },
    { id: 'price', showWhen: { field: 'meal', equals: 'paid' } },
    { id: 'meal', showWhen: [{ field: 'where', equals: 'hall' }, { field: 'booking', equals: ['own', ''] }] },
];

test('a list of conditions: all of them must hold, and it follows each input', () => {
    const { controls, shown } = visible(fields(), { booking: 'own', where: 'hall', meal: 'paid' });
    assert.deepEqual(shown(), ['tickets', 'food', 'price', 'meal']);

    controls.where.value = 'online';
    controls.where.fire('change');
    assert.deepEqual(shown(), ['tickets']);

    controls.where.value = 'hall';
    controls.where.fire('change');
    controls.booking.value = 'elsewhere';
    controls.booking.fire('change');
    assert.deepEqual(shown(), []); // price too: the field it depends on is hidden
});

test('without its input on the page, the record says; a new record has none', () => {
    assert.deepEqual(visible(fields(), { where: 'hall', meal: 'off' }, { booking: 'elsewhere' }).shown(), []);
    assert.deepEqual(visible(fields(), { where: 'hall', meal: 'off' }).shown(), ['tickets', 'food', 'meal']);
});

test('a choice with nothing to choose is left out only when it asks for that', async () => {
    const { context } = page(['form/data-providers.js'], { fetch: async (url) => {
        if (url === '/down') {
            throw new Error('offline');
        }

        return url === '/error' ? answer({ success: false }, false) : answer({ success: true, data: url.includes('none') ? [] : [{ value: 'a', label: 'A' }] });
    } });
    const meta = { fields: [
        { id: 'title' },
        { id: 'plain', optionsFrom: { url: '/none' } },
        { id: 'hidden', optionsFrom: { url: '/none', hideWhenEmpty: true } },
        { id: 'hidden-with-empty', optionsFrom: { url: '/none', hideWhenEmpty: true, empty: 'None' } },
        { id: 'kept', optionsFrom: { url: '/some', hideWhenEmpty: true } },
        // Not answered: who may choose must not lose the field.
        { id: 'error', optionsFrom: { url: '/error', hideWhenEmpty: true } },
        { id: 'offline', optionsFrom: { url: '/down', hideWhenEmpty: true } },
    ] };
    await context.loadRemoteFieldOptions(meta);
    assert.deepEqual(meta.fields.map((field) => field.id), ['title', 'plain', 'kept', 'error', 'offline']);
});
