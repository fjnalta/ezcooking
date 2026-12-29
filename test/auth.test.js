"use strict";

const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { startApp, PASSWORD } = require('./helper');

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

test('protected pages lead to the login and back', async () => {
    const client = app.client();
    for (const url of ['/dish', '/myDishes', '/user/remi', '/admin', '/admin/categories', '/settings']) {
        const response = await client.get(url);
        assert.equal(response.status, 302, url);
        assert.equal(response.location, '/login', url);
    }
    assert.equal((await client.login('remi')).location, '/settings');
    assert.equal((await client.get('/settings')).status, 200);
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

test('the session cookie is protected and renewed on login', async () => {
    const client = app.client();
    await client.get('/settings');
    const before = client.cookie;
    const response = await client.login('remi');
    assert.notEqual(client.cookie, before);
    assert.match(response.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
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
