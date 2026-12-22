/** Run: npm test. The API client signs in with the page's session: no token, the CSRF token on every call. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

/** The real api-client.js on a page with these metas; every fetch is noted and answered with `status`. */
function client({ metas = {}, cookie = '', status = 200, body = { success: true, message: 'Unauthenticated.' } } = {}) {
    const calls = [];
    const window = { location: { origin: 'https://host.example', href: 'https://host.example/admin/users' }, dispatchEvent() {} };
    const context = createContext({
        window, URL, Headers, AbortController, setTimeout, clearTimeout, console: { log() {}, warn() {}, error() {} },
        CustomEvent: class {},
        document: {
            cookie,
            querySelector: (selector) => {
                const name = selector.match(/meta\[name="(.+)"\]/)?.[1];
                return name in metas ? { content: metas[name], getAttribute: () => metas[name] } : null;
            },
        },
        fetch: async (url, options) => {
            calls.push({ url, options });
            return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
        },
    });
    runInContext(readFileSync(new URL('../../public/js/api-client.js', import.meta.url), 'utf8') + '\n;globalThis.client = apiClient;', context);
    return { api: context.client, calls };
}

test('calls carry the session cookie and the CSRF token, never a token of the page', async () => {
    const { api, calls } = client({ metas: { 'csrf-token': 'csrf-1', 'sanctum-token': '5|full-rights' } });
    await api.delete('/api/foundation/v1/entity/delete/things/1');
    await api.post('/admin/roles/details', { name: 'x' }, { headers: { 'X-CSRF-TOKEN': 'csrf-form' } });

    assert.equal(calls[0].options.credentials, 'same-origin');
    assert.equal(calls[0].options.headers.get('X-CSRF-TOKEN'), 'csrf-1');
    assert.equal(calls[1].options.headers.get('X-CSRF-TOKEN'), 'csrf-form');
    calls.forEach((call) => assert.equal(call.options.headers.get('Authorization'), null));
});

test('without the page\'s meta it uses Laravel\'s cookie, and another site gets neither', async () => {
    const { api, calls } = client({ cookie: 'a=1; XSRF-TOKEN=abc%3D; b=2' });
    await api.get('/api/user-interface/v1/form/x');
    await api.get('https://other.example/list');

    assert.equal(calls[0].options.headers.get('X-XSRF-TOKEN'), 'abc=');
    assert.equal(calls[1].options.headers.get('X-XSRF-TOKEN'), null);
});

test('a session that is over is said in words', async () => {
    const page = { 'csrf-token': 'csrf-1', 'iq-viewer': '7' };
    assert.match((await client({ metas: page, status: 419 }).api.post('/x')).message, /open for too long/);
    const ended = await client({ metas: page, status: 401 }).api.get('/x');
    assert.deepEqual([ended.success, /sign in again/.test(ended.message)], [false, true]);
    // A guest's page: the server's own answer.
    assert.equal((await client({ status: 401 }).api.get('/x')).message, 'Unauthenticated.');
});
