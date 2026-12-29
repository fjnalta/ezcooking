"use strict";

const runtime = require('../../config').runtime;

class AuthMiddleware {

    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    /**
     * Loads the user of the current session into res.auth.
     * The user is read on every request, so role changes and deletions apply immediately.
     */
    loadUser = async (req, res, next) => {
        if (req.session.userId) {
            let user = await this.dbHandler.userHandler.getUserById(req.session.userId);
            // sessions created before the last password change are no longer valid
            if (user && user.password_changed === req.session.passwordChanged) {
                res.auth = {
                    id: user.id,
                    username: user.username,
                    given_name: user.given_name,
                    family_name: user.family_name,
                    email: user.email,
                    privileges: user.role === 'admin' ? 'A' : 'U'
                };
            }
        }
        next();
    };

    checkUserPermissions = (req, res, next) => {
        if (res.auth) {
            next();
        } else if (req.method === 'GET') {
            // continue with the requested page after login
            req.session.returnTo = req.originalUrl;
            res.redirect('/login');
        } else {
            res.sendStatus(401);
        }
    };

    checkUserDishPermissions = async (req, res, next) => {
        if (res.auth.privileges === 'A' || await this.dbHandler.dishHandler.isUserDishOwner(res.auth.username, req.params.id)) {
            next();
        } else {
            this.denyAccess(res);
        }
    };

    checkAdminPermission = (req, res, next) => {
        if (res.auth.privileges === 'A') {
            next();
        } else {
            this.denyAccess(res);
        }
    };

    denyAccess = (res) => {
        res.status(403).render('errors/noPermissionError', {
            session: res.auth,
            runtime: runtime
        });
    };
}

module.exports = AuthMiddleware;
