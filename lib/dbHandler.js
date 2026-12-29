"use strict";

const config = require('../config');
const mysql = require('mysql2/promise');

const DishHandler = require('./dbHandler/dishHandler');
const CategoryHandler = require('./dbHandler/categoryHandler');
const AdminHandler = require('./dbHandler/adminHandler');
const UserHandler = require('./dbHandler/userHandler');

class DbHandler {

    constructor() {
        this.mySQLPool = mysql.createPool(config.mysql);

        // mysql2 resolves to [rows, fields] - the handlers only need the rows
        const db = {
            query: async (options, values) => (await this.mySQLPool.query(options, values))[0]
        };

        this.dishHandler = new DishHandler(db);
        this.categoryHandler = new CategoryHandler(db);
        this.adminHandler = new AdminHandler(db);
        this.userHandler = new UserHandler(db);
        console.log('DbHandler initialized');
    }

    /**
     * Closes all connections, needed by command line scripts to exit cleanly
     */
    close = () => this.mySQLPool.end();
}

module.exports = DbHandler;
