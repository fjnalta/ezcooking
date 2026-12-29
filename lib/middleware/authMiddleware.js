"use strict";

const { UserError } = require('../errors');

class AuthMiddleware {

    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    /**
     * Loads the user of the current session into res.locals.user, which is also available in all views.
     * The user is read on every request, so role changes and deletions apply immediately.
     */
    loadUser = async (req, res, next) => {
        res.locals.user = undefined;
        if (req.session.userId) {
            let user = await this.dbHandler.userHandler.getUserById(req.session.userId);
            // sessions created before the last password change are no longer valid
            if (user && user.password_changed === req.session.passwordChanged) {
                res.locals.user = {
                    id: user.id,
                    username: user.username,
                    given_name: user.given_name,
                    family_name: user.family_name,
                    email: user.email,
                    isAdmin: user.role === 'admin'
                };
            }
        }
        next();
    };

    requireUser = (req, res, next) => {
        if (res.locals.user) {
            next();
        } else if (req.method === 'GET') {
            // continue with the requested page after login
            req.session.returnTo = req.originalUrl;
            res.redirect('/login');
        } else {
            throw new UserError(401, 'Du bist nicht mehr angemeldet. Bitte melde dich in einem neuen Tab an und versuche es noch einmal.');
        }
    };

    requireAdmin = (req, res, next) => {
        this.requireUser(req, res, () => {
            if (!res.locals.user.isAdmin) {
                throw new UserError(403, 'Du hast keine Berechtigung für diesen Bereich.');
            }
            next();
        });
    };
}

module.exports = AuthMiddleware;
