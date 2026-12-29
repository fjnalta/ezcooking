"use strict";

/**
 * Forwards rejections of async route handlers to the express error handler.
 * Without this, a failing handler would terminate the whole node process.
 */
module.exports = (handler) => async (req, res, next) => {
    try {
        await handler(req, res, next);
    } catch (e) {
        next(e);
    }
};
