"use strict";

const fs = require('fs');
const os = require('os');
const path = require('path');
const mysql = require('mysql2/promise');
const createApp = require('../lib/app');
const migrate = require('../lib/migrate');

const database = {
    host: process.env.TEST_DB_HOST,
    port: Number(process.env.TEST_DB_PORT || 3306),
    user: process.env.TEST_DB_USER,
    password: process.env.TEST_DB_PASSWORD,
    database: process.env.TEST_DB_NAME || 'ezcooking_test'
};
if (!database.host || !/test/.test(database.database)) {
    throw new Error('Start the tests with "npm test". The name of the test database must contain "test", as it is emptied.');
}

const PASSWORD = 'correct horse 42';
const TABLES = ['session', 'dish_ingredients', 'dish_category', 'dish', 'ingredient', 'category_subcategory', 'category_category', 'category_unit', 'user'];

// smallest valid images
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** The server needs a moment to start */
const connect = async () => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await mysql.createConnection({...database, multipleStatements: true});
        } catch (e) {
            if (attempt === 100) {
                throw e;
            }
            await new Promise((resolve) => setTimeout(resolve, 200));
        }
    }
};

const listen = async (config) => {
    const { app, dbHandler } = createApp(config);
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    return {
        url: 'http://127.0.0.1:' + server.address().port,
        dbHandler: dbHandler,
        stop: async () => {
            server.closeAllConnections();
            await new Promise((resolve) => server.close(resolve));
            await dbHandler.close();
        }
    };
};

/**
 * Starts the app on a random port with an empty database and an own upload directory
 */
const startApp = async () => {
    const connection = await connect();
    await connection.query('SET FOREIGN_KEY_CHECKS = 0; DROP TABLE IF EXISTS ' + TABLES.join(', ') + '; SET FOREIGN_KEY_CHECKS = 1');
    await connection.end();
    await migrate(database);

    const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ezcooking-test-'));
    const config = {
        env: {sessionSecret: 'test-secret', uploadDir: uploadDir},
        mysql: database,
        runtime: {about: {name: 'Test', town: 'Landau', postalCode: 76829, country: 'Germany', homepage: 'ezlife.eu'}}
    };
    const { url, dbHandler, stop } = await listen(config);

    await dbHandler.userHandler.createUser({username: 'admin', password: PASSWORD, role: 'admin'});
    await dbHandler.userHandler.createUser({username: 'remi', password: PASSWORD, role: 'user'});
    const category = await dbHandler.categoryHandler.createCategory('Suppe', 'suppe.jpg');
    const subCategory = await dbHandler.categoryHandler.createSubCategory(category, 'Eintopf', 'eintopf.jpg');

    return {
        url, uploadDir, dbHandler, category, subCategory,
        query: dbHandler.query,
        /** Second instance with the same data, like after a restart */
        restart: () => listen(config),
        client: () => new Client(url),
        login: async (username) => {
            const client = new Client(url);
            await client.login(username);
            return client;
        },
        stop: async () => {
            await stop();
            fs.rmSync(uploadDir, {recursive: true});
        }
    };
};

/** Minimal browser with a session cookie, redirects are not followed */
class Client {
    constructor(url) {
        this.url = url;
        this.cookie = undefined;
    }

    request = async (method, path, body, headers = {}) => {
        const response = await fetch(this.url + path, {
            method: method,
            redirect: 'manual',
            headers: {Accept: 'text/html', ...(this.cookie ? {Cookie: this.cookie} : {}), ...headers},
            body: body === undefined || body instanceof FormData ? body : new URLSearchParams(body)
        });
        const cookie = response.headers.get('set-cookie');
        if (cookie) {
            this.cookie = cookie.split(';')[0];
        }
        return {
            status: response.status,
            location: response.headers.get('location'),
            headers: response.headers,
            text: await response.text()
        };
    };

    get = (path) => this.request('GET', path);

    post = (path, body = {}) => this.request('POST', path, body);

    login = (username, password = PASSWORD) => this.post('/login', {username: username, password: password});

    /** Sends the recipe form like public/js/dish-form.js */
    saveDish = async (path, dish) => {
        const response = await this.request('POST', path, dishForm(dish), {Accept: 'application/json'});
        return {...response, body: JSON.parse(response.text)};
    };
}

const form = (fields, image) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) {
        for (const v of [value].flat()) {
            data.append(name, v);
        }
    }
    if (image) {
        data.append('image', new Blob([image]), 'image.png');
    }
    return data;
};

const dishForm = ({ image, ingredients, ...fields }) => form({...fields, ingredients: JSON.stringify(ingredients)}, image);

module.exports = { startApp, database, form, PASSWORD, PNG };
