"use strict";

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test, before, after } = require('node:test');
const { startApp, form, PASSWORD, PNG } = require('./helper');

let app;
let admin;
before(async () => {
    app = await startApp();
    admin = await app.login('admin');
});
after(() => app.stop());

const userId = async (username) => (await app.query('SELECT id FROM user WHERE username = ?', [username]))[0]?.id;
/** Message on the page after the redirect */
const messageAfter = async (response) => {
    assert.equal(response.status, 302);
    return (await admin.get(response.location)).text.match(/class="flash[^>]*>([^<]*)</)[1];
};

test('the administration is only available for admins', async () => {
    const remi = await app.login('remi');
    for (const url of ['/admin', '/admin/users/new', '/admin/categories', '/admin/categories/new', '/admin/categories/' + app.category]) {
        assert.equal((await remi.get(url)).status, 403, url);
        assert.equal((await admin.get(url)).status, 200, url);
    }
    assert.equal((await remi.post('/admin/users', {username: 'evil', password: PASSWORD, role: 'admin'})).status, 403);
    assert.equal((await remi.post('/admin/categories', form({name: 'Evil'}, PNG))).status, 403);
    assert.equal(await userId('evil'), undefined);
    assert.deepEqual(fs.readdirSync(app.uploadDir), []);
});

test('users are created, changed and deleted', async () => {
    const create = (username, password = PASSWORD, role = 'user') => admin.post('/admin/users', {username, password, role});
    assert.match(await messageAfter(await create('franzi')), /franzi wurde angelegt/);
    assert.match(await messageAfter(await create('FRANZI')), /bereits vergeben/);
    assert.match(await messageAfter(await create('x y')), /Benutzername/);
    assert.match(await messageAfter(await create('kurz', '1234567')), /Passwort/);
    assert.match(await messageAfter(await create('rolle', PASSWORD, 'root')), /Berechtigung/);

    const url = '/admin/users/' + await userId('franzi');
    const franzi = await app.login('franzi');
    assert.equal((await franzi.get('/admin')).status, 403);
    await admin.post(url + '/role', {role: 'admin'});
    assert.equal((await franzi.get('/admin')).status, 200, 'applies to the running session');

    await admin.post(url + '/password', {password: 'another password'});
    assert.equal((await franzi.get('/settings')).status, 302, 'the reset ends all sessions');
    assert.equal((await franzi.login('franzi', 'another password')).status, 302);

    await admin.post(url + '/delete');
    assert.equal((await franzi.get('/settings')).status, 302);
    assert.equal(await userId('franzi'), undefined);
});

test('admins cannot lock themselves out', async () => {
    const url = '/admin/users/' + await userId('admin');
    assert.equal((await admin.post(url + '/role', {role: 'user'})).status, 400);
    assert.equal((await admin.post(url + '/delete')).status, 400);
    assert.equal((await admin.get('/admin')).status, 200);
});

test('a category is saved with its image and can be used for recipes', async () => {
    const response = await admin.post('/admin/categories', form({name: 'Brotzeit'}, PNG));
    assert.match(response.location, /^\/admin\/categories\/\d+$/);
    assert.match(await messageAfter(response), /„Brotzeit“ wurde angelegt/);

    const overview = (await app.client().get('/category')).text;
    assert.match(overview, /Brotzeit/);
    const image = overview.match(/\/uploads\/[0-9a-f]{32}\.png/)[0];
    assert.equal((await app.client().get(image)).headers.get('content-type'), 'image/png');

    assert.match(await messageAfter(await admin.post(response.location + '/subcategories', form({name: 'Aufstrich'}))), /„Aufstrich“ wurde angelegt/);
    assert.match((await admin.get('/dish')).text, /Aufstrich/);
});

test('a category without image is saved as well', async () => {
    await admin.post('/admin/categories', form({name: 'Ohne Bild'}));
    assert.match((await app.client().get('/category')).text, /Ohne Bild/);
});

test('invalid categories are rejected', async () => {
    const create = async (name, image) => messageAfter(await admin.post('/admin/categories', form({name}, image)));
    assert.match(await create('  '), /Namen/);
    assert.match(await create('suppe'), /gibt es bereits/);
    assert.match(await create('Kein Bild', Buffer.from('this is just a text')), /JPEG/);
    const sub = await admin.post('/admin/categories/' + app.category + '/subcategories', form({name: 'Eintopf'}));
    assert.match(await messageAfter(sub), /gibt es bereits/);
});

test('categories are renamed and keep or replace their image', async () => {
    const url = '/admin/categories/' + app.category;
    await admin.post(url, form({name: 'Suppen'}));
    assert.deepEqual(await app.query('SELECT name, image_name FROM category_category WHERE id = ?', [app.category]), [{name: 'Suppen', image_name: 'suppe.jpg'}]);
    await admin.post(url, form({name: 'Suppen'}, PNG));
    assert.match((await app.query('SELECT image_name FROM category_category WHERE id = ?', [app.category]))[0].image_name, /\.png$/);
    assert.ok(fs.existsSync('public/img/categories/suppe.jpg'), 'images of the repository are not deleted');

    await admin.post('/admin/subcategories/' + app.subCategory, form({name: 'Eintöpfe'}));
    assert.match((await app.client().get('/category/' + app.category)).text, /Eintöpfe/);
});

test('only unused categories can be deleted', async () => {
    const id = await app.dbHandler.dishHandler.createDish({
        name: 'Gulasch', shortDescription: '', duration: 90, preparation: 'x', subCategories: [app.subCategory], ingredients: []
    }, null, 'remi');
    const deleteSub = () => admin.post('/admin/subcategories/' + app.subCategory + '/delete');
    const deleteCategory = () => admin.post('/admin/categories/' + app.category + '/delete');

    assert.match(await messageAfter(await deleteSub()), /enthält noch Rezepte/);
    assert.match(await messageAfter(await deleteCategory()), /hat noch Unterkategorien/);
    await app.dbHandler.dishHandler.deleteDish(id);
    assert.match(await messageAfter(await deleteSub()), /wurde gelöscht/);
    assert.match(await messageAfter(await deleteCategory()), /wurde gelöscht/);
    assert.equal((await app.client().get('/category/' + app.category)).status, 404);
});
