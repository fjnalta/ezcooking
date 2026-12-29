"use strict";

// Creates a user or resets the password of an existing one, a random password is printed:
// npm run user:create -- <username> [--admin]
const crypto = require('crypto');
const config = require('../config');
const DbHandler = require('../lib/dbHandler');
const { isValidUsername } = require('../lib/validation');

(async () => {
    const args = process.argv.slice(2);
    const username = args.find((arg) => !arg.startsWith('--'));
    const isAdmin = args.includes('--admin');

    if (!isValidUsername(username)) {
        throw new Error('Usage: npm run user:create -- <username> [--admin]');
    }

    const dbHandler = new DbHandler(config.mysql);
    try {
        const password = crypto.randomBytes(12).toString('base64url');
        const user = await dbHandler.userHandler.getUserByName(username);
        if (user) {
            await dbHandler.userHandler.setPassword(user.id, password);
            if (isAdmin) {
                await dbHandler.userHandler.setRole(user.id, 'admin');
            }
            console.log('Password of existing user ' + user.username + ' was reset');
        } else {
            await dbHandler.userHandler.createUser({
                username: username,
                password: password,
                role: isAdmin ? 'admin' : 'user'
            });
            console.log('User ' + username + ' created');
        }
        console.log('Password: ' + password);
    } finally {
        await dbHandler.close();
    }
})().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
});
