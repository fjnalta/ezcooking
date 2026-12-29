"use strict";

const runtime = require('../../config').runtime;
const { isValidUsername, isValidPassword, isValidRole, optionalText } = require('../validation');

class AdminRoutes {
    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    getAdmin = (req, res) => {
        return this.renderAdmin(res);
    };

    createUser = async (req, res) => {
        let { username, password, role } = req.body;

        if (!isValidUsername(username)) {
            return this.renderAdmin(res.status(400), {error: 'Der Benutzername muss 2 bis 30 Zeichen lang sein (Buchstaben, Ziffern, Punkt, Unterstrich, Bindestrich).'});
        }
        if (!isValidPassword(password)) {
            return this.renderAdmin(res.status(400), {error: 'Das Passwort muss 8 bis 128 Zeichen lang sein.'});
        }
        if (!isValidRole(role)) {
            return this.renderAdmin(res.status(400), {error: 'Ungültige Berechtigung.'});
        }

        let created = await this.dbHandler.userHandler.createUser({
            username: username,
            password: password,
            role: role,
            email: optionalText(req.body.email),
            given_name: optionalText(req.body.givenName),
            family_name: optionalText(req.body.familyName)
        });
        if (!created) {
            return this.renderAdmin(res.status(409), {error: 'Der Benutzername ist bereits vergeben.'});
        }
        return this.renderAdmin(res, {success: 'Benutzer ' + username + ' wurde angelegt.'});
    };

    setUserPassword = async (req, res) => {
        if (!isValidPassword(req.body.password)) {
            return this.renderAdmin(res.status(400), {error: 'Das Passwort muss 8 bis 128 Zeichen lang sein.'});
        }
        await this.dbHandler.userHandler.setPassword(req.params.id, req.body.password);
        return this.renderAdmin(res, {success: 'Das Passwort wurde geändert.'});
    };

    setUserRole = async (req, res) => {
        if (!isValidRole(req.body.role)) {
            return this.renderAdmin(res.status(400), {error: 'Ungültige Berechtigung.'});
        }
        await this.dbHandler.userHandler.setRole(req.params.id, req.body.role);
        return this.renderAdmin(res, {success: 'Die Berechtigung wurde geändert.'});
    };

    deleteUser = async (req, res) => {
        await this.dbHandler.userHandler.deleteUser(req.params.id);
        return this.renderAdmin(res, {success: 'Der Benutzer wurde gelöscht.'});
    };

    /**
     * Admins manage their own account in the settings. As they can neither demote nor delete
     * themselves, at least one admin always remains.
     */
    rejectOwnAccount = (req, res, next) => {
        if (Number(req.params.id) === res.auth.id) {
            return this.renderAdmin(res.status(400), {error: 'Das eigene Konto kann hier nicht geändert werden.'});
        }
        next();
    };

    renderAdmin = async (res, message = {}) => {
        res.render('admin', {
            session: res.auth,
            users: await this.dbHandler.userHandler.getUsers(),
            message: message,
            runtime : runtime
        });
    };

    setDishOwner = async (req, res) => {
        let data = await this.dbHandler.adminHandler.setDishOwner(res.auth.username, req.params.id);
        if(data) {
            res.redirect('/mydishes');
        } else {
            res.sendStatus(500);
        }
    };

    addCategory = async (req, res) => {
        // Handle if an image was sent
        let filename;
        if (req.file) {
            filename = req.file.filename;
        } else {
            filename = 'no_image';
        }

        let data = await this.dbHandler.adminHandler.addCategory(req.body.categoryName, filename);
        if(data) {
            res.redirect('/admin');
        } else {
            res.sendStatus(500);
        }
    };
}

module.exports = AdminRoutes;