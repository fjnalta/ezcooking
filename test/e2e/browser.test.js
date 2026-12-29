"use strict";

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after, beforeEach, afterEach } = require('node:test');
const launchBrowser = require('../../scripts/browser');
const { startApp, PASSWORD, PNG } = require('../helper');

let app;
let browser;
let page;
let problems;

before(async () => {
    app = await startApp();
    browser = await launchBrowser();
});
after(async () => {
    await browser?.close();
    await app?.stop();
});

beforeEach(async () => {
    problems = [];
    const context = await browser.createBrowserContext();
    page = await context.newPage();
    // violations of the content security policy are reported as console errors
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
        if (!request.url().startsWith(app.url) && !/^(data|blob):/.test(request.url())) {
            problems.push('external request: ' + request.url());
        }
    });
});
afterEach(async () => {
    await page.browserContext().close();
    assert.deepEqual(problems, []);
});

const open = (url) => page.goto(app.url + url, {waitUntil: 'networkidle0'});
const submit = (selector) => Promise.all([page.waitForNavigation({waitUntil: 'networkidle0'}), page.click(selector)]);
const text = (selector) => page.$eval(selector, (el) => el.textContent.trim());

const login = async (username) => {
    await open('/login');
    await page.type('#username', username);
    await page.type('#password', PASSWORD);
    await submit('main button[type=submit]');
};

test('a recipe is created with the editor, changed, found and deleted', async () => {
    const image = path.join(app.uploadDir, 'photo.png');
    fs.writeFileSync(image, PNG);

    await login('remi');
    await open('/dish');
    await page.type('#name', 'Linsen und Spätzle');
    await page.type('#duration', '40');
    await (await page.$('#image')).uploadFile(image);
    await page.waitForFunction(() => document.getElementById('image-preview').src.startsWith('blob:'));

    // without a category the server answers with a message and the input is kept
    await page.type('.ingredient-row [data-field=name]', 'Linsen');
    await page.type('.ingredient-row [data-field=count]', '500');
    await page.click('trix-editor');
    await page.click('[data-trix-attribute=number]');
    await page.keyboard.type('Linsen kochen');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Spätzle dazu');
    await page.click('#dish-form > button');
    await page.waitForSelector('#form-error:not([hidden])');
    assert.match(await text('#form-error'), /Kategorie/);
    // the browser logs the rejected request
    assert.match(problems.pop(), /status of 400/);

    await page.click('.category-group summary');
    await page.click('.category-group input');
    await page.click('#add-ingredient');
    await page.type('.ingredient-row:last-child [data-field=name]', 'Spätzle');
    await page.type('.ingredient-row:last-child [data-field=count]', '1/2');
    await page.select('.ingredient-row:last-child [data-field=unit]', '2');
    await submit('#dish-form > button');

    assert.equal(await text('h1'), 'Linsen und Spätzle');
    assert.deepEqual(await page.$$eval('.prose ol li', (items) => items.map((li) => li.textContent)), ['Linsen kochen', 'Spätzle dazu']);
    assert.equal(await page.$eval('.recipe-photo', (img) => img.naturalWidth), 1);
    assert.match(await text('.ingredients li:last-child'), /1\/2 kg\s+Spätzle/);

    // the editor keeps the text when nothing is changed
    await submit('a[href$="/edit"]');
    await submit('#dish-form > button');
    assert.equal(await page.$$eval('.prose ol li', (items) => items.length), 2);

    await open('/browse');
    await page.type('#search', 'gibtesnicht');
    await page.waitForFunction(() => /Nichts gefunden/.test(document.getElementById('results').textContent));
    await page.$eval('#search', (input) => { input.value = ''; });
    await page.type('#search', 'linsen');
    await page.waitForFunction(() => document.querySelectorAll('.recipe-card').length === 1);

    await open('/myDishes');
    await page.click('form[data-confirm] button');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog .button:not(.danger)');
    await page.waitForFunction(() => !document.querySelector('dialog'));
    await page.click('form[data-confirm] button');
    await submit('dialog .button.danger');
    assert.match(await text('.flash'), /gelöscht/);
});

test('an admin adds a category', async () => {
    await login('admin');
    await open('/admin/categories');
    await submit('a[href="/admin/categories/new"]');
    await page.type('#name', 'Brotzeit');
    await submit('main button[type=submit]');
    await submit('a[href$="/subcategories/new"]');
    await page.type('#name', 'Aufstrich');
    await submit('main button[type=submit]');
    assert.match(await text('.rows'), /Aufstrich/);
});

test('no page is wider than the screen of a phone', async () => {
    await app.dbHandler.dishHandler.createDish({
        name: 'Donaudampfschifffahrtsgesellschaftskapitänssuppe', shortDescription: 'Für 4 Personen', duration: 30, preparation: '<p>Kochen</p>',
        subCategories: [app.subCategory], ingredients: [{name: 'Knoblauchzehen, fein gehackt', count: '1/2-1', unit: 8}]
    }, null, 'admin');
    const id = (await app.query('SELECT MAX(id) AS id FROM dish'))[0].id;
    await login('admin');
    for (const width of [320, 390, 768, 1280]) {
        await page.setViewport({width: width, height: 800, isMobile: width < 700, hasTouch: width < 700});
        for (const url of ['/', '/browse', '/category', '/category/' + app.category, '/dish/' + id, '/dish/' + id + '/edit', '/myDishes', '/settings', '/admin', '/admin/users/new', '/admin/categories', '/admin/categories/' + app.category]) {
            await open(url);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            assert.ok(overflow <= 0, url + ' at ' + width + 'px: ' + overflow);
        }
    }
});
