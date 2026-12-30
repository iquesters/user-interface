/** Delete in a form: the list the record is in is read again, and people read why it was refused. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { El, page, settle } from './page.mjs';

/** A page with two lists; the open record is in the second one. */
function open(answer) {
    const did = [];
    const list = (name) => ({ __viewManager: { recordDeleted: async () => did.push(name) } });
    const { context, form } = page(['table/table-constants.js', 'form/form.js'], {
        addEventListener() {},
        confirm: () => true,
        entityRecordUrl: (action, entity, uid) => `/${action}/${entity}/${uid}`,
        apiClient: { delete: async (url) => { did.push(url); return answer; } },
        showSnackbar: (message, type) => did.push([type, message]),
        setInboxDetailOpen: (panel, shown) => did.push(shown ? 'open' : 'closed'),
    });
    context.console = { ...console, error() {} };
    context.document.querySelector = () => list('first list');
    const panel = new El('div');
    const box = { __listTable: { __sourceTable: list('its list') }, __rightPanel: panel };
    form.dataset.entityUid = 'r-1';
    form.closest = (selector) => (selector === '.inbox-view-container' ? box : selector === '.inbox-detail-content' ? panel : null);

    return { context, form, panel, did };
}

test('a deleted record leaves its own list, with the answer\'s message', async () => {
    const { context, form, panel, did } = open({ success: true, message: 'Room deleted.' });
    await context.handleFormDeleteAction(form, { entity: 'event_rooms' });
    await settle();
    assert.deepEqual(did, ['/delete/event_rooms/r-1', 'closed', ['success', 'Room deleted.'], 'its list']);
    assert.match(panel.innerHTML, /Select an item/);
});

test("the record's uid is one part of the form's address, whatever it holds", () => {
    const { context } = open({});
    assert.equal(context.recordEndpoint('/events/{uid}/crew', '01ABC'), '/events/01ABC/crew');
    assert.equal(context.recordEndpoint('/events/{uid}/crew', '../admin/x?'), '/events/..%2Fadmin%2Fx%3F/crew');
    assert.equal(context.recordEndpoint('/events', undefined), '/events');
    assert.equal(context.recordEndpoint(null, '01ABC'), null);
});

test('a form with only an endpoint deletes there', async () => {
    const { context, form, did } = open({ success: true, message: 'Question removed.' });
    await context.handleFormDeleteAction(form, { endpoint: '/community/fields/r-1', method: 'PUT' });
    await settle();
    assert.deepEqual(did, ['/community/fields/r-1', 'closed', ['success', 'Question removed.'], 'its list']);
});

test('without an entity there is a Delete only where the schema says so', () => {
    const { context } = open({});
    const may = (schema, formMode) => context.applyModeOverrides({ ...schema, formMode }).allowDelete;
    const field = { endpoint: '/community/fields/{uid}', modes: { edit: { allowDelete: true } } };
    assert.deepEqual([may(field, 'view'), may(field, 'edit'), may(field, 'create')], [true, true, false]);
    // Its endpoint may take only the save.
    for (const modes of [undefined, {}, { edit: { allowCancel: false } }, { view: { allowDelete: false } }]) {
        assert.deepEqual([may({ endpoint: '/events/{uid}/register', modes }, 'view'), may({ endpoint: '/events/{uid}/register', modes }, 'edit')], [false, false]);
    }
    assert.equal(may({ modes: { edit: { endpoint: '/things/{uid}', allowDelete: true } } }, 'view'), false);
    // With one it is there unless the schema says no, as before.
    assert.equal(may({ entity: 'event_rooms' }, 'view'), true);
    assert.equal(may({ entity: 'event_days', modes: { view: { allowDelete: false } } }, 'view'), false);
});

test('a refused delete says why and changes nothing', async () => {
    const { context, form, panel, did } = open({ success: false, status: 409, message: 'Talk has been started, so it can\'t be deleted.', errors: { code: 'in_use' } });
    await context.handleFormDeleteAction(form, { entity: 'business-entity/event-agenda-session' });
    await settle();
    assert.deepEqual(did, ['/delete/business-entity/event-agenda-session/r-1', ['error', 'Talk has been started, so it can\'t be deleted.']]);
    assert.equal(panel.innerHTML, undefined);
});
