"use strict";

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { startApp } = require('./helper');

let app;
let guest;
const PUBLIC_DIR = path.join(__dirname, '../public');

const addDish = (name, shortDescription, ingredient) => app.dbHandler.dishHandler.createDish({
    name: name, shortDescription: shortDescription, duration: 20, preparation: '<p>Kochen</p>', subCategories: [app.subCategory],
    ingredients: [{name: ingredient, count: '1', unit: 1}]
}, null, 'remi');

before(async () => {
    app = await startApp();
    guest = app.client();
    for (let i = 1; i <= 13; i++) {
        await addDish('Suppe ' + String(i).padStart(2, '0'), i === 13 ? '100% scharf' : 'mild', i === 1 ? 'Kürbis' : 'Karotte');
    }
});
after(() => app.stop());

test('public pages are available without login', async () => {
    for (const url of ['/', '/browse', '/category', '/category/' + app.category, '/category/' + app.category + '/sub/' + app.subCategory, '/dish/1', '/login']) {
        const response = await guest.get(url);
        assert.equal(response.status, 200, url);
        assert.match(response.text, /<\/html>/, url);
    }
});

test('the list is split into pages and invalid page numbers are tolerated', async () => {
    const count = (html) => html.match(/class="card recipe-card"/g).length;
    assert.equal(count((await guest.get('/browse')).text), 12);
    assert.equal(count((await guest.get('/browse?page=2')).text), 1);
    assert.equal(count((await guest.get('/browse?page=99')).text), 1);
    for (const page of ['0', '-1', 'abc', '1&page=2']) {
        assert.equal((await guest.get('/browse?page=' + page)).status, 200, page);
    }
});

test('search finds names, descriptions and ingredients', async () => {
    const names = async (search) => [...(await guest.get('/browse?search=' + encodeURIComponent(search))).text.matchAll(/<h2>(Suppe \d+)<\/h2>/g)].map((m) => m[1]);
    assert.deepEqual(await names('suppe 05'), ['Suppe 05']);
    assert.deepEqual(await names('kürbis'), ['Suppe 01']);
    assert.deepEqual(await names('100%'), ['Suppe 13']);
    assert.deepEqual(await names('%'), ['Suppe 13']);
    assert.deepEqual(await names("' OR 1=1 --"), []);
});

test('search text is escaped', async () => {
    const response = await guest.get('/browse?search=' + encodeURIComponent('"><script>alert(1)</script>'));
    assert.doesNotMatch(response.text, /<script>alert/);
});

test('unknown pages show an error page', async () => {
    for (const url of ['/nope', '/dish/999', '/dish/abc', '/category/999', '/category/1/sub/999', '/category/999/sub/1', '/uploads/nope']) {
        const response = await guest.get(url);
        assert.equal(response.status, 404, url);
        assert.match(response.text, /gibt es nicht/, url);
    }
});

test('unexpected errors do not reveal details', async (t) => {
    t.mock.method(console, 'error', () => {});
    t.mock.method(app.dbHandler.dishHandler, 'getLatestDishes', async () => { throw new Error('secret detail'); });
    // the route calls the handler dynamically, so the mock is used
    const response = await guest.get('/');
    assert.equal(response.status, 500);
    assert.doesNotMatch(response.text, /secret detail/);
});

test('missing uploads are replaced by a placeholder', async () => {
    const response = await guest.get('/uploads/' + '0'.repeat(32));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /svg/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('security headers only allow own scripts', async () => {
    const policy = (await guest.get('/')).headers.get('content-security-policy');
    assert.match(policy, /default-src 'self'/);
    assert.doesNotMatch(policy, /unsafe-inline|script-src/);
});

test('the app can be installed on the home screen', async () => {
    const html = (await guest.get('/')).text;
    assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest">/);
    assert.match(html, /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png">/);
    assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);

    const manifest = JSON.parse((await guest.get('/manifest.webmanifest')).text);
    assert.equal(manifest.display, 'standalone');

    const size = (file) => {
        const png = fs.readFileSync(path.join(PUBLIC_DIR, file));
        return png.readUInt32BE(16) + 'x' + png.readUInt32BE(20);
    };
    for (const icon of manifest.icons) {
        assert.equal(size(icon.src), icon.sizes, icon.src);
    }
    assert.equal(size('icons/apple-touch-icon.png'), '180x180');
});
