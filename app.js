"use strict";

const config = require('./config');
const { app } = require('./lib/app')(config);

app.listen(config.env.port, (err) => {
    if (err) {
        throw err;
    }
    console.log('Server started at Port ' + config.env.port);
});
