"use strict";

const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { createHash } = require('node:crypto');
const { deleteExpiredSessions } = require('../lib/session');
const { startApp, form, PASSWORD } = require('./helper');

const hash = (text) => createHash('sha256').update(text).digest('hex');

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

test('protected pages lead to the login and back', async () => {
    const client = app.client();
    for (const url of ['/dish', '/myDishes', '/user/remi', '/admin', '/admin/categories', '/settings']) {
        const response = await client.get(url);
        assert.equal(response.status, 302, url);
        assert.equal(response.location, '/login?next=' + encodeURIComponent(url), url);
    }
    const login = (next) => client.post('/login?next=' + encodeURIComponent(next), {username: 'remi', password: PASSWORD});
    assert.equal((await login('/browse?search=a&page=2')).location, '/browse?search=a&page=2');
    assert.equal((await client.get('/settings')).status, 200);
    for (const target of ['https://example.com', '//example.com', '/\\example.com', '/.//example.com', 'javascript:alert(1)']) {
        assert.equal((await login(target)).location, '/', target);
    }
});

test('writing requests without login are rejected', async () => {
    for (const url of ['/dish', '/dish/1', '/dish/1/delete', '/dish/1/assign', '/settings/password', '/admin/users', '/admin/categories']) {
        assert.equal((await app.client().post(url)).status, 401, url);
    }
});

test('wrong credentials are rejected with the same message', async () => {
    const message = /Benutzername oder Passwort ist falsch/;
    for (const credentials of [{username: 'remi', password: 'wrong'}, {username: 'nobody', password: PASSWORD}, {}, {'username[a]': '1', password: 'x'}]) {
        const response = await app.client().post('/login', credentials);
        assert.equal(response.status, 401);
        assert.match(response.text, message);
    }
});

test('every login creates a new persistent and protected session cookie', async () => {
    const client = app.client();
    const first = await client.login('remi');
    const before = client.cookie;
    await client.login('remi');
    assert.notEqual(client.cookie, before);

    const cookie = first.headers.get('set-cookie');
    assert.match(cookie, /^ezcooking=.*Path=\/.*HttpOnly; SameSite=Lax/);
    const days = (new Date(cookie.match(/Expires=([^;]+)/)[1]) - Date.now()) / 86400000;
    assert.ok(days > 179 && days <= 180, String(days));
});

test('via https a separate secure cookie is used', async () => {
    const client = app.client();
    const response = await client.request('POST', '/login', {username: 'remi', password: PASSWORD}, {'X-Forwarded-Proto': 'https'});
    assert.match(response.headers.get('set-cookie'), /^__Host-ezcooking=.*Secure/);
    assert.equal((await client.request('GET', '/settings', undefined, {'X-Forwarded-Proto': 'https'})).status, 200);
});

test('sessions survive a restart of the app', async () => {
    const client = await app.login('remi');
    const restarted = await app.restart();
    try {
        client.url = restarted.url;
        assert.equal((await client.get('/settings')).status, 200);
    } finally {
        await restarted.stop();
    }
});

test('guests do not get a session', async () => {
    const count = async () => (await app.query('SELECT COUNT(*) AS c FROM session'))[0].c;
    const before = await count();
    const guest = app.client();
    for (const url of ['/', '/login', '/settings', '/nope']) {
        assert.equal((await guest.get(url)).headers.get('set-cookie'), null, url);
    }
    await guest.login('remi', 'wrong');
    assert.equal(await count(), before);
});

test('the database does not contain the session id', async () => {
    const client = await app.login('remi');
    const sid = decodeURIComponent(client.cookie.split('=')[1]).slice(2).split('.')[0];
    const rows = await app.query('SELECT * FROM session');
    assert.ok(!JSON.stringify(rows).includes(sid));
    assert.ok(rows.some((row) => row.id_hash === hash(sid)));
});

test('sessions in use are extended once a day', async () => {
    const client = await app.login('remi');
    const id = hash(decodeURIComponent(client.cookie.split('=')[1]).slice(2).split('.')[0]);
    const read = async () => (await app.query('SELECT data, expires_at FROM session WHERE id_hash = ?', [id]))[0];
    const age = async (days) => {
        const data = JSON.parse((await read()).data);
        data.renewedAt = Date.now() - days * 86400000;
        await app.query('UPDATE session SET data = ?, expires_at = ? WHERE id_hash = ?', [JSON.stringify(data), Date.now() + 1000000, id]);
    };

    await age(0.5);
    const before = (await read()).expires_at;
    assert.equal((await client.get('/')).headers.get('set-cookie'), null);
    assert.equal((await read()).expires_at, before);

    await age(2);
    assert.match((await client.get('/')).headers.get('set-cookie'), /Expires=/);
    assert.ok((await read()).expires_at > Date.now() + 179 * 86400000);
});

test('expired sessions are ignored and cleaned up', async () => {
    const client = await app.login('remi');
    await app.query('UPDATE session SET expires_at = ?', [Date.now() - 1000]);
    assert.equal((await client.get('/settings')).status, 302);
    const valid = await app.login('remi');
    await deleteExpiredSessions(app.dbHandler.query);
    assert.equal((await app.query('SELECT COUNT(*) AS c FROM session'))[0].c, 1);
    assert.equal((await valid.get('/settings')).status, 200);
});

test('a running request cannot bring back a session after logout', async (t) => {
    const client = await app.login('admin');
    const cookie = client.cookie;
    // the request is stopped after its session has been loaded
    const original = app.dbHandler.categoryHandler.isCategoryNameTaken;
    let reached;
    let proceed;
    const isReached = new Promise((resolve) => { reached = resolve; });
    const canProceed = new Promise((resolve) => { proceed = resolve; });
    t.mock.method(app.dbHandler.categoryHandler, 'isCategoryNameTaken', async (...args) => {
        reached();
        await canProceed;
        return original(...args);
    });
    const running = client.post('/admin/categories', form({name: 'Langsam'}));
    await isReached;
    await client.post('/logout');
    proceed();
    assert.equal((await running).status, 302);

    client.cookie = cookie;
    assert.equal((await client.get('/settings')).status, 302);
});

test('logout ends the session', async () => {
    const client = await app.login('remi');
    const cookie = client.cookie;
    await client.post('/logout');
    client.cookie = cookie;
    assert.equal((await client.get('/settings')).status, 302);
});

test('changing the password keeps only the current session', async () => {
    const client = await app.login('remi');
    const other = await app.login('remi');
    const change = (currentPassword, newPassword, confirmPassword = newPassword) =>
        client.post('/settings/password', {currentPassword, newPassword, confirmPassword});

    assert.equal((await change('wrong', 'new password 1')).status, 400);
    assert.equal((await change(PASSWORD, 'short')).status, 400);
    assert.equal((await change(PASSWORD, 'new password 1', 'new password 2')).status, 400);
    assert.equal((await change(PASSWORD, 'new password 1')).status, 302);

    assert.match((await client.get('/settings')).text, /Passwort geändert/);
    assert.doesNotMatch((await client.get('/settings')).text, /Passwort geändert/, 'the message is only shown once');
    assert.equal((await other.get('/settings')).status, 302);
    assert.equal((await app.client().login('remi')).status, 401);
    assert.equal((await app.client().login('remi', 'new password 1')).status, 302);
});

test('passwords are stored as salted hash', async () => {
    const users = await app.query('SELECT password_hash FROM user');
    assert.equal(new Set(users.map((user) => user.password_hash)).size, users.length);
    assert.ok(users.every((user) => /^[0-9a-f]{32}:[0-9a-f]{128}$/.test(user.password_hash)));
});

// has to be the last test, as it blocks further logins
test('too many failed logins are blocked', async () => {
    let response;
    for (let i = 0; i < 11; i++) {
        response = await app.client().login('admin', 'wrong');
    }
    assert.equal(response.status, 429);
    assert.equal((await app.client().login('admin')).status, 429);
});
