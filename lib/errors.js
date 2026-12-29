"use strict";

/**
 * Error with a message that is shown to the user
 */
class UserError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

module.exports = { UserError };
