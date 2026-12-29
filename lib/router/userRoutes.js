"use strict";

const runtime = require('../../config').runtime;
const { isValidPassword } = require('../validation');

class UserRoutes {
    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    getLogin = (req, res) => {
        if (res.auth) {
            res.redirect('/');
        } else {
            this.renderLogin(res);
        }
    };

    login = async (req, res) => {
        let { username, password } = req.body;
        let user;
        if (typeof username === 'string' && typeof password === 'string') {
            user = await this.dbHandler.userHandler.authenticate(username.trim(), password);
        }
        if (!user) {
            this.renderLogin(res.status(401), 'Benutzername oder Passwort ist falsch.');
            return;
        }

        let returnTo = req.session.returnTo || '/';
        await this.startSession(req, user.id, user.password_changed);
        res.redirect(returnTo);
    };

    loginLimitReached = (req, res) => {
        this.renderLogin(res.status(429), 'Zu viele fehlgeschlagene Anmeldungen. Bitte später erneut versuchen.');
    };

    logout = (req, res, next) => {
        req.session.destroy((err) => err ? next(err) : res.redirect('/'));
    };

    getUserInformation = async (req, res) => {
        res.render('user', {
            session: res.auth,
            data: {
                user: req.params.id,
                dishes: await this.dbHandler.dishHandler.getDishes(req.params.id)
            },
            runtime: runtime
        });
    };

    getSettings = (req, res) => {
        this.renderSettings(res);
    };

    changePassword = async (req, res) => {
        let { currentPassword, newPassword, confirmPassword } = req.body;

        if (!isValidPassword(newPassword)) {
            this.renderSettings(res.status(400), {error: 'Das neue Passwort muss 8 bis 128 Zeichen lang sein.'});
        } else if (newPassword !== confirmPassword) {
            this.renderSettings(res.status(400), {error: 'Die neuen Passwörter stimmen nicht überein.'});
        } else if (typeof currentPassword !== 'string'
            || !await this.dbHandler.userHandler.authenticate(res.auth.username, currentPassword)) {
            this.renderSettings(res.status(400), {error: 'Das aktuelle Passwort ist falsch.'});
        } else {
            let passwordChanged = await this.dbHandler.userHandler.setPassword(res.auth.id, newPassword);
            // keep the current session, all others are invalid now
            await this.startSession(req, res.auth.id, passwordChanged);
            this.renderSettings(res, {success: 'Das Passwort wurde geändert.'});
        }
    };

    /**
     * Assigns the user to a new session id to prevent session fixation
     */
    startSession = (req, userId, passwordChanged) => new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) {
                reject(err);
                return;
            }
            req.session.userId = userId;
            req.session.passwordChanged = passwordChanged;
            resolve();
        });
    });

    renderLogin = (res, error) => {
        res.render('login', {
            session: res.auth,
            error: error,
            runtime: runtime
        });
    };

    renderSettings = (res, message = {}) => {
        res.render('settings', {
            session: res.auth,
            message: message,
            runtime: runtime
        });
    };
}

module.exports = UserRoutes;
