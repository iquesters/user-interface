/** Values in a list are text: HTML someone typed as a name must not become part of the page. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const page = createContext({ document: { addEventListener() {} }, window: {} });
for (const file of ['table-constants', 'table-renderers', 'table-runtime']) {
    runInContext(readFileSync(new URL(`../../public/js/table/${file}.js`, import.meta.url), 'utf8'), page);
}

const bad = '<img src=x onerror="alert(1)">';
const safe = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;';
const row = { uid: 'a-1', name: bad, event: { title: bad }, meta: [{ meta_key: 'city', meta_value: bad }], count: 0, empty: null };

test('table view: plain, linked, nested and meta values', () => {
    assert.equal(page.renderCell({ data: 'name' }, row, ''), safe);
    assert.equal(page.renderCell({ data: 'event.title' }, row, ''), safe);
    assert.equal(page.renderCell({ data: 'meta.city' }, row, ''), safe);
    const link = page.renderCell({ data: 'name', link: true }, row, 'form');
    assert.ok(link.startsWith('<a href=') && link.includes(`>${safe}</a>`));
});

test('rows without a card of their own', () => {
    const html = page.renderInboxRow(row, [{ data: 'name', title: 'Name' }, { data: 'event.title', title: 'Event' }]);
    assert.ok(!html.includes('<img'));
    assert.equal(html.split(safe).length - 1, 4); // the value and its tooltip, twice
});

test('other values stay as they were', () => {
    assert.equal(page.renderCell({ data: 'count' }, row, ''), '0');
    assert.equal(page.renderCell({ data: 'empty' }, row, ''), '');
});
