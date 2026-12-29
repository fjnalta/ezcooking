"use strict";

const { isValidPassword } = require('../validation');

class UserRoutes {
    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    getLogin = (req, res) => {
        if (res.locals.user) {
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
            this.renderLogin(res.status(401), 'Benutzername oder Passwort ist falsch.', username);
            return;
        }

        let returnTo = req.session.returnTo || '/';
        await this.startSession(req, user.id, user.password_changed);
        res.redirect(returnTo);
    };

    loginLimitReached = (req, res) => {
        this.renderLogin(res.status(429), 'Zu viele fehlgeschlagene Anmeldungen. Bitte versuche es später noch einmal.');
    };

    logout = (req, res, next) => {
        req.session.destroy((err) => err ? next(err) : res.redirect('/'));
    };

    getUserInformation = async (req, res) => {
        res.render('user', {
            username: req.params.username,
            dishes: await this.dbHandler.dishHandler.getDishesOfUser(req.params.username)
        });
    };

    getSettings = (req, res) => {
        res.render('settings', {error: undefined});
    };

    changePassword = async (req, res) => {
        let { currentPassword, newPassword, confirmPassword } = req.body;
        let user = res.locals.user;
        let error;

        if (!isValidPassword(newPassword)) {
            error = 'Das neue Passwort muss 8 bis 128 Zeichen lang sein.';
        } else if (newPassword !== confirmPassword) {
            error = 'Die neuen Passwörter stimmen nicht überein.';
        } else if (typeof currentPassword !== 'string'
            || !await this.dbHandler.userHandler.authenticate(user.username, currentPassword)) {
            error = 'Das aktuelle Passwort ist falsch.';
        }
        if (error) {
            res.status(400).render('settings', {error: error});
            return;
        }

        let passwordChanged = await this.dbHandler.userHandler.setPassword(user.id, newPassword);
        // keep the current session, all others are invalid now
        await this.startSession(req, user.id, passwordChanged);
        res.flash('success', 'Passwort geändert. Andere Geräte wurden abgemeldet.');
        res.redirect('/settings');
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

    renderLogin = (res, error, username) => {
        res.render('login', {error: error, username: typeof username === 'string' ? username : ''});
    };
}

module.exports = UserRoutes;
