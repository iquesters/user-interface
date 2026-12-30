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

test("a section's component reads the form's own address, but not twice what the list has given", async () => {
    const asked = [];
    const { context } = open({});
    Object.assign(context, {
        fetchComponentTemplate: async () => ({ success: true, html: 'x', bindings: {} }),
        fetchSessionJsonData: async (url) => { asked.push(url); return { roles: 'Admin' }; },
        hydrateComponentTemplate: (html, bindings, record) => JSON.stringify(record),
    });
    const show = async (formMeta, recordUrl, recordSource = 'record-section') => {
        asked.length = 0;
        const container = new El('div');
        await context.renderFormViewComponent(container, formMeta, { dataset: { entityUid: 'a', recordSource, recordUrl }, __entityDataCache: { uid: 'a', name: 'Ann', roles: 'old' } }, 'x.details');
        return [JSON.parse(container.innerHTML), [...asked]];
    };
    const given = { uid: 'a', name: 'Ann', roles: 'old' };
    const fresh = { uid: 'a', name: 'Ann', roles: 'Admin' };

    // Its own address: read, over what the list has.
    assert.deepEqual(await show({ dataEndpoint: '/people/{uid}' }, ''), [fresh, ['/people/a']]);
    assert.deepEqual(await show({ dataEndpoint: '/people/{uid}' }, '/people/data/a'), [fresh, ['/people/a']]);
    // The address the record came from, or none of its own: not again.
    assert.deepEqual(await show({ dataEndpoint: '/people/data/{uid}' }, '/people/data/a'), [given, []]);
    assert.deepEqual(await show({ entity: 'people' }, '/people/data/a'), [given, []]);
    assert.deepEqual(await show({}, ''), [given, []]);
    // Only the list's row, and an entity: the entity's record, as on a page of its own.
    assert.deepEqual(await show({ entity: 'people' }, ''), [fresh, ['/show/people/a']]);
    assert.deepEqual(await show({ entity: 'people' }, undefined, undefined), [{ uid: 'a', name: 'Ann', roles: 'Admin' }, ['/show/people/a']]);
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

test('Edit, then Cancel in a record section shows the record it was opened with', async () => {
    const { context } = open({});
    let next = null;
    const container = {
        set innerHTML(html) { next = { dataset: {}, closest: () => container }; },
        querySelector: () => next,
    };
    Object.assign(context, {
        resolveInboxDetailContext: () => null,
        showFormSkeleton() {},
        getCachedFormSchema: () => null,
        setTableUrlRecord() {},
        fetchHtmlComponent: async () => ({ success: true, html: 'x' }),
        // The edit form reads the entity's own record.
        setupForm: async (made) => { if (made.dataset.formMode === 'edit') made.__entityDataCache = { uid: 'a', name: 'Ann' }; },
        setupCoreFormElement() {},
        initializeDetailViewScripts() {},
    });
    const record = { uid: 'a', name: 'Ann', status_html: 'Active' };
    const view = { dataset: { entityUid: 'a', recordSource: 'record-section', recordUrl: '/people/data/a' }, __entityDataCache: record, closest: () => container };

    await context.switchFormMode(view, 'edit', { id: 'person' });
    const edit = next;
    edit.dataset.entityUid = 'a';
    assert.equal(edit.dataset.recordSource, undefined); // it reloads after saving

    await context.switchFormMode(edit, 'view', { id: 'person' });
    assert.notEqual(next, edit);
    assert.equal(next.__entityDataCache, record);
    assert.deepEqual([next.dataset.recordSource, next.dataset.recordUrl], ['record-section', '/people/data/a']);
});

test("a section has the whole record only when the list's address gave it", async () => {
    const form = { id: 'person', dataset: {}, querySelector: () => null };
    let answer = { name: 'Ann' };
    const { context } = page(['table/table-constants.js', 'table/table-record-sections.js'], { addEventListener() {} });
    Object.assign(context, {
        tableRecordDataUrl: () => '/people/data/a',
        isSkeletonSection: () => false,
        fetchSessionJsonData: async () => answer,
        fetchHtmlComponent: async () => ({ success: true, html: 'x' }),
        setupForm: async () => {},
    });
    const show = async (row) => {
        const record = await context.loadSectionRecord({}, row);
        await context.renderSectionForm({ innerHTML: 'x', querySelector: () => form }, { form: 'person' }, record, () => {});
        return record;
    };
    const record = await show({ uid: 'a' });
    assert.equal(form.dataset.recordUrl, '/people/data/a');

    answer = null; // e.g. an error: only what the list has
    await show(record);
    assert.equal(form.dataset.recordUrl, '');
});

test("a Create popup for a record (uid_from) doesn't look for a record of its own", async () => {
    const names = new Proxy({}, { get: (_, key) => String(key) });
    const asked = [];
    const { context } = page(['table/table-constants.js', 'form/form.js'], {
        addEventListener() {}, HTML_TAG: names, INPUT_TYPE: names, ATTR_CONS: names, STYLE_CLASS: names,
    });
    Object.assign(context, {
        isTableRowForOwnRecord: () => false,
        fetchFormRecord: async (formMeta, uid) => { asked.push(`${formMeta.formMode} ${uid}`); return null; },
        loadRemoteFieldOptions: async () => { throw new Error('far enough'); },
    });
    for (const formMode of ['create', 'edit']) {
        const form = new El('form');
        form.dataset.entityUid = 'event-1';
        await assert.rejects(context.renderFormForModal(form, { id: 'room-add', entity: 'event_rooms', formMode }), /far enough/);
    }
    assert.deepEqual(asked, ['edit event-1']);
});
