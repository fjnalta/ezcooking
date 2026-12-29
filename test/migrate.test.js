"use strict";

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startApp, database } = require('./helper');
const migrate = require('../lib/migrate');

test('running the migration again keeps all data', async () => {
    const app = await startApp();
    try {
        await app.query("DELETE FROM category_unit WHERE name = 'Pfund'");
        await migrate(database);
        assert.equal((await app.query('SELECT COUNT(*) AS c FROM category_unit'))[0].c, 12);
        assert.equal((await app.query('SELECT COUNT(*) AS c FROM user'))[0].c, 2);
    } finally {
        await app.stop();
    }
});
