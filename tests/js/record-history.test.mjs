/** Which records get a History tab (js/table/table-record-history.js). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('../../public/js/table/table-record-history.js', import.meta.url), 'utf8');

function urlOf(schema, record, base = 'https://host.test/activities/of') {
    const page = createContext({ document: { querySelector: () => (base ? { content: base } : null) } });
    runInContext(source, page);
    return page.recordHistoryUrl(schema, record);
}

test('a table that asks for it gets the history of its own records', () => {
    assert.equal(urlOf({ entity: 'orders', history: true }, { uid: 'a-1' }), 'https://host.test/activities/of/orders/a-1');
    assert.equal(urlOf({ entity: 'my-orders', history: 'orders' }, { uid: 'a-1' }), 'https://host.test/activities/of/orders/a-1');
    assert.equal(urlOf({ entity: 'roles', history: true }, { id: 4 }), 'https://host.test/activities/of/roles/4');
});

test('no History tab: not asked for, a person who may not read the log, or no record', () => {
    assert.equal(urlOf({ entity: 'orders' }, { uid: 'a-1' }), null);
    assert.equal(urlOf({ entity: 'orders', history: true }, { uid: 'a-1' }, null), null);
    assert.equal(urlOf({ entity: 'orders', history: true }, {}), null);
});
