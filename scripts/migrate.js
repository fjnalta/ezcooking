"use strict";

// Creates the user table if it does not exist yet: npm run db:migrate
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

(async () => {
    const connection = await mysql.createConnection(config.mysql);
    try {
        await connection.query(fs.readFileSync(path.join(__dirname, '../db/user.sql'), 'utf8'));
        console.log('User table is available');
    } finally {
        await connection.end();
    }
})().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
});
