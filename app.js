"use strict";

const config = require('./config');
const createApp = require('./lib/app');
const migrate = require('./lib/migrate');
const { deleteExpiredSessions } = require('./lib/session');

const CLEANUP_INTERVAL = 15 * 60 * 1000;

const main = async () => {
    await migrate(config.mysql);

    const { app, dbHandler } = createApp(config);
    const server = app.listen(config.env.port, (err) => {
        if (err) {
            throw err;
        }
        console.log('Server started at Port ' + config.env.port);
    });

    const cleanup = () => deleteExpiredSessions(dbHandler.query).catch((e) => console.error('Error deleting expired sessions', e));
    cleanup();
    const timer = setInterval(cleanup, CLEANUP_INTERVAL);

    // finish running requests before the process ends
    const shutdown = () => {
        clearInterval(timer);
        server.close(async () => {
            await dbHandler.close();
            process.exit(0);
        });
        server.closeIdleConnections();
        setTimeout(() => process.exit(1), 8000).unref();
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
};

main().catch((e) => {
    console.error('Start failed', e);
    process.exit(1);
});
