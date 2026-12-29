"use strict";

const mysql = require('mysql2/promise');

const DishHandler = require('./dbHandler/dishHandler');
const CategoryHandler = require('./dbHandler/categoryHandler');
const UserHandler = require('./dbHandler/userHandler');

// mysql2 resolves to [rows, fields] - the handlers only need the rows
const rowsOnly = (connection) => async (sql, values) => (await connection.query(sql, values))[0];

class DbHandler {

    constructor(mysqlConfig) {
        this.pool = mysql.createPool(mysqlConfig);

        this.query = rowsOnly(this.pool);

        const db = {
            query: this.query,
            transaction: this.transaction
        };

        this.dishHandler = new DishHandler(db);
        this.categoryHandler = new CategoryHandler(db);
        this.userHandler = new UserHandler(db);
    }

    /**
     * Runs all queries of the callback in one transaction, an error undoes all of them
     * @param callback receives the query function to use
     */
    transaction = async (callback) => {
        const connection = await this.pool.getConnection();
        try {
            await connection.beginTransaction();
            const result = await callback(rowsOnly(connection));
            await connection.commit();
            return result;
        } catch (e) {
            await connection.rollback();
            throw e;
        } finally {
            connection.release();
        }
    };

    /**
     * Closes all connections
     */
    close = () => this.pool.end();
}

module.exports = DbHandler;
