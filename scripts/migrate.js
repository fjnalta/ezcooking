"use strict";

// Creates all missing tables: npm run db:migrate
const config = require('../config');

require('../lib/migrate')(config.mysql).then(() => console.log('Database is up to date'), (e) => {
    console.error(e.message);
    process.exitCode = 1;
});
