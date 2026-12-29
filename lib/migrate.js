"use strict";

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

/**
 * Creates all missing tables
 * @param mysqlConfig connection options from config.json
 */
module.exports = async (mysqlConfig) => {
    const connection = await mysql.createConnection({...mysqlConfig, multipleStatements: true});
    try {
        await connection.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
    } finally {
        await connection.end();
    }
};
