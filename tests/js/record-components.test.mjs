/** What a record component can hold: a list of its own, and a part the module draws itself. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

function load(extra = {}) {
    const context = createContext({ console: { ...console, warn() {} }, window: {}, document: {}, CustomEvent: class {}, ...extra });
    for (const file of ['table-constants', 'table-cache', 'table-providers', 'table-renderers', 'table-record-sections', 'table-runtime']) {
        runInContext(readFileSync(new URL(`../../public/js/table/${file}.js`, import.meta.url), 'utf8'), context);
    }
    return context;
}

const list = {
    type: 'list',
    paths: ['items'],
    item: {
        html: '<li>__NAME__ __NOTE__</li>',
        bindings: {
            __NAME__: { type: 'text', paths: ['name'] },
            __NOTE__: { type: 'template', fields: { value: { paths: ['note'] } }, condition: 'value', template: '(__VALUE__)', fallback_template: '' },
        },
    },
    template: '<ul>__ITEMS__</ul>',
    fallback_template: '<p>None</p>',
};

test("a record's own list, one item each, its words as text", () => {
    const { hydrateComponentTemplate } = load();
    const html = hydrateComponentTemplate('__LINES__', { __LINES__: list }, { items: [{ name: '<b>Pass</b>', note: 'two' }, { name: 'Costs $& $1' }] });
    assert.equal(html, '<ul><li>&lt;b&gt;Pass&lt;/b&gt; (two)</li><li>Costs $&amp; $1 </li></ul>');
    for (const items of [[], null, undefined, 'text']) {
        assert.equal(hydrateComponentTemplate('__LINES__', { __LINES__: list }, { items }), '<p>None</p>');
    }
});

test('the other values, a line each with its icon; an empty one is left out', () => {
    const { hydrateComponentTemplate } = load();
    const rows = { type: 'key_value_rows', rows: [{ icon: 'building', label: 'Organisation', paths: ['organisation'] }, { label: 'Note', paths: ['note'] }, { label: 'Gone', paths: ['gone'] }], row_template: '<p class="fa-__ICON__">__LABEL__: __VALUE__</p>' };
    assert.equal(hydrateComponentTemplate('__INFO__', { __INFO__: rows }, { organisation: 'Club', note: '$& <i>' }), '<p class="fa-building">Organisation: Club</p><p class="fa-">Note: $&amp; &lt;i&gt;</p>');
});

test('a part the module draws: only from this site, filled once the component shows', async () => {
    const asked = [];
    const context = load({ fetch: async (url) => { asked.push(url); return url.includes('bad') ? { ok: false, status: 500 } : { ok: true, text: async () => '<b>menus</b>' }; } });
    const part = (url, uid = 'e 1') => context.hydrateComponentTemplate('__P__', { __P__: { type: 'html', url } }, { uid });
    assert.match(part('/events/{uid}/links'), /data-component-html="\/events\/e%201\/links"/);
    for (const url of ['https://example.com/x', '//example.com/x', '/\\example.com', '', undefined]) {
        assert.equal(part(url), '');
    }
    // In a section of its own, and only for the records that have it.
    const inSection = (row) => context.hydrateComponentTemplate('__P__', { __P__: { type: 'html', url: '/plan/{uid}', template: '<section>__HTML__</section>', when: { has_plan: '1' } } }, { uid: 'a', ...row });
    assert.match(inSection({ has_plan: '1' }), /^<section><div data-component-html="\/plan\/a">.*<\/div><\/section>$/);
    assert.equal(inSection({ has_plan: '0' }), '');

    const node = (url) => ({ dataset: { componentHtml: url }, innerHTML: '', removeAttribute() { this.done = true; } });
    const parts = [node('/events/1/links'), node('/bad')];
    await context.loadComponentParts({ querySelectorAll: () => parts });
    assert.deepEqual(asked, ['/events/1/links', '/bad']);
    assert.equal(parts[0].innerHTML, '<b>menus</b>');
    assert.match(parts[1].innerHTML, /could not be shown/);
    assert.ok(parts.every((p) => p.done));
});

test('while it loads: the shape made from the component, else a few lines without a picture', () => {
    const { renderComponentSkeleton, renderRecordSkeleton } = load();
    assert.match(renderRecordSkeleton({ __recordSkeleton: '<i class="own"></i>' }), /<i class="own"><\/i>/);
    assert.match(renderComponentSkeleton(), /placeholder/);
    assert.doesNotMatch(renderRecordSkeleton(), /rounded-circle/);
});

test('a page of rows that loads later: rows in the list\'s own shape, no picture it does not have', () => {
    const { showTableLoader } = load();
    const loading = (schema) => {
        const tbody = {};
        showTableLoader({ querySelector: () => tbody, classList: { contains: (name) => name === 'inbox-list-table' }, __sourceTable: { __viewManager: { schema } } });
        return tbody.innerHTML;
    };
    assert.equal(loading({ __rowSkeleton: '<i class="own"></i>' }).split('<i class="own"></i>').length, 11);
    assert.match(loading({}), /placeholder/);
    assert.doesNotMatch(loading({}), /rounded-circle/);
});

test("an opened record keeps its own shape until its form is there; the other sections don't get it", () => {
    const { isSkeletonSection } = load();
    const [edit, view, more] = [{ form: 'a', mode: 'edit' }, { form: 'b' }, { form: 'c', mode: 'view' }];
    const record = [edit, view, more];
    assert.deepEqual(record.map((s) => isSkeletonSection({ __recordSkeleton: '<i></i>', record }, s)), [false, true, false]);
    assert.equal(isSkeletonSection({ record }, view), false);
    const component = { component: 'x.details' };
    assert.equal(isSkeletonSection({ __recordSkeleton: '<i></i>', record: [component, view] }, view), false);
});

test("a section whose form can't be loaded says so instead of loading for ever; drawn again, it stays as it was", async () => {
    const context = load({ setupForm() {} });
    context.fetchHtmlComponent = async () => ({ success: false, message: 'Server error' });
    const section = { form: 'b' };
    const schema = { __recordSkeleton: '<i></i>', record: [section] };

    await assert.rejects(context.renderSectionForm({ innerHTML: '' }, section, { uid: 'a' }, null, schema), /Server error/);
    await assert.rejects(context.renderSectionForm({ innerHTML: '' }, section, { uid: 'a' }, null), /Server error/);
    const shown = { innerHTML: '<form></form>' };
    await context.renderSectionForm(shown, section, { uid: 'a' }, null, schema);
    assert.equal(shown.innerHTML, '<form></form>');
});

test('a component the page brought is not asked for; another one is', async () => {
    const asked = [];
    const parsed = (html) => ({ innerHTML: html, content: { querySelector: () => null } });
    const context = load({
        apiClient: { get: async (url) => { asked.push(url); return { success: true, data: { html: '<i>asked</i>' } }; } },
        document: {
            querySelector: (selector) => (selector === 'script[data-component-templates]' ? { textContent: '{"demo.summary":"<b>own</b>"}' } : null),
            createElement: () => { let html = ''; return { set innerHTML(value) { html = value; }, get innerHTML() { return html; }, content: parsed('').content }; },
        },
    });
    assert.equal((await context.fetchComponentTemplate('demo.summary')).html, '<b>own</b>');
    assert.deepEqual(asked, []);
    assert.equal((await context.fetchComponentTemplate('demo.details')).html, '<i>asked</i>');
    assert.equal(asked.length, 1);
    assert.equal(context.pageJson('script[data-table-schema="x"]'), null);
});
