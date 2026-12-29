"use strict";

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test, before, after } = require('node:test');
const { startApp, PNG } = require('./helper');

let app;
let remi;
let admin;
let dish;

before(async () => {
    app = await startApp();
    remi = await app.login('remi');
    admin = await app.login('admin');
    dish = {
        name: 'Kürbissuppe',
        shortDescription: 'Für 4 Personen',
        duration: '45',
        subCategories: String(app.subCategory),
        ingredients: [{name: 'Kürbis', count: '1', unit: '7'}, {name: 'Sahne', count: '200', unit: '3'}],
        preparation: '<div>Alles <strong>kochen</strong></div>'
    };
});
after(() => app.stop());

const create = async (changes = {}, client = remi) => (await client.saveDish('/dish', {...dish, ...changes})).body.url;
const uploads = () => fs.readdirSync(app.uploadDir);

test('a recipe is created with all its data', async () => {
    const response = await remi.saveDish('/dish', {...dish, image: PNG});
    assert.equal(response.status, 201);
    const page = (await app.client().get(response.body.url)).text;
    for (const text of ['Kürbissuppe', 'Für 4 Personen', '45 min', 'Suppe: Eintopf', 'Sahne', 'Alles <strong>kochen</strong>', 'remi']) {
        assert.ok(page.includes(text), text);
    }
    assert.ok(page.indexOf('Kürbis</span>') < page.indexOf('Sahne</span>'), 'ingredients keep their order');

    const image = page.match(/\/uploads\/[0-9a-f]{32}\.png/)[0];
    const upload = await app.client().get(image);
    assert.equal(upload.headers.get('content-type'), 'image/png');
    assert.match((await remi.get('/myDishes')).text, /Kürbissuppe/);
});

test('incomplete recipes are rejected with a message and store nothing', async () => {
    const count = async () => (await app.query('SELECT COUNT(*) AS c FROM dish'))[0].c;
    const before = await count();
    const files = uploads().length;
    const invalid = {
        'Namen': {name: '  '},
        'Minuten': {duration: 'lange'},
        'Kategorie': {subCategories: []},
        'mindestens eine Zutat': {ingredients: []},
        'Menge': {ingredients: [{name: 'Salz', count: 'etwas', unit: '1'}]},
        'Einheit': {ingredients: [{name: 'Salz', count: '1', unit: 'x'}]},
        'Zubereitung': {preparation: '<div><br></div>'},
        'JPEG': {image: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')}
    };
    for (const [message, changes] of Object.entries(invalid)) {
        const response = await remi.saveDish('/dish', {image: PNG, ...dish, ...changes});
        assert.equal(response.status, 400, message);
        assert.match(response.body.error, new RegExp(message));
    }
    assert.equal(await count(), before);
    assert.equal(uploads().length, files);
});

test('a failing query undoes the whole recipe', async (t) => {
    t.mock.method(console, 'error', () => {});
    const files = uploads().length;
    // unit 999 violates the foreign key after the dish has been inserted
    const response = await remi.saveDish('/dish', {...dish, name: 'Halbes Rezept', image: PNG, ingredients: [{name: 'Salz', count: '1', unit: '999'}]});
    assert.equal(response.status, 500);
    assert.deepEqual(await app.query("SELECT id FROM dish WHERE name = 'Halbes Rezept'"), []);
    assert.equal(uploads().length, files);
});

test('scripts are removed from the preparation', async () => {
    const attack = '<p onclick="alert(1)">Text</p><script>alert(2)</script><img src=x onerror=alert(3)>' +
        '<a href="javascript:alert(4)">Link</a><iframe src="https://example.com"></iframe><svg onload=alert(5)>';
    const url = await create({preparation: attack});
    const stored = (await app.query('SELECT preparation FROM dish WHERE id = ?', [url.split('/')[2]]))[0].preparation;
    assert.doesNotMatch(stored, /alert|script|onerror|<img|iframe|svg/);
    assert.match(stored, /<p>Text<\/p>/);
});

test('recipes which were stored unfiltered by older versions are shown safely', async () => {
    const id = (await create()).split('/')[2];
    await app.query('UPDATE dish SET preparation = ? WHERE id = ?', ['<p>Alt</p><img src=x onerror=alert(1)>', id]);
    assert.doesNotMatch((await remi.get('/dish/' + id)).text, /onerror/);
    assert.doesNotMatch((await remi.get('/dish/' + id + '/edit')).text, /onerror/);

    await app.query('UPDATE dish SET preparation = ? WHERE id = ?', ['Schritt 1\nSchritt 2', id]);
    assert.match((await remi.get('/dish/' + id)).text, /Schritt 1<br \/>Schritt 2/);
});

test('a recipe is updated and the old image is deleted', async () => {
    const url = await create({image: PNG});
    const [image] = (await app.client().get(url)).text.match(/[0-9a-f]{32}\.png/);

    await remi.saveDish(url, {...dish, name: 'Ohne neues Bild', ingredients: [{name: 'Kürbis', count: '2', unit: '7'}]});
    const page = (await app.client().get(url)).text;
    assert.match(page, /Ohne neues Bild/);
    assert.doesNotMatch(page, /Sahne/);
    assert.ok(page.includes(image), 'the image is kept without a new upload');

    await remi.saveDish(url, {...dish, image: PNG});
    assert.ok(!uploads().includes(image));
    assert.equal((await app.query("SELECT COUNT(*) AS c FROM ingredient WHERE name = 'Kürbis'"))[0].c, 1);
});

test('only the owner and admins may edit, only the owner may delete', async () => {
    const url = await create({}, admin);
    assert.equal((await remi.get(url + '/edit')).status, 403);
    assert.equal((await remi.saveDish(url, dish)).status, 403);
    assert.equal((await remi.post(url + '/delete')).status, 403);
    assert.equal((await remi.post(url + '/assign')).status, 403);

    const foreign = await create();
    assert.equal((await admin.get(foreign + '/edit')).status, 200);
    assert.equal((await admin.post(foreign + '/delete')).status, 403);
    assert.equal((await admin.post(foreign + '/assign')).status, 302);
    assert.equal((await admin.post(foreign + '/delete')).status, 302);
});

test('a deleted recipe is gone together with its image', async () => {
    const files = uploads().length;
    const url = await create({name: 'Kurzlebig', image: PNG});
    assert.equal((await remi.post(url + '/delete')).location, '/myDishes');
    assert.match((await remi.get('/myDishes')).text, /„Kurzlebig“ wurde gelöscht/);
    assert.equal((await remi.get(url)).status, 404);
    assert.equal(uploads().length, files);
});
