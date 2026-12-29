"use strict";

const { hashPassword, verifyPassword } = require('../password');

// Verified for unknown users, so response times do not reveal which usernames exist
const dummyHash = hashPassword('');

class UserHandler {

    constructor(db) {
        this.db = db;
    }

    getUsers = () => {
        return this.db.query("SELECT id, username, email, given_name, family_name, role, (SELECT COUNT(*) FROM dish WHERE creator = user.username) AS dishes FROM user ORDER BY username");
    };

    getUserById = async (id) => {
        let res = await this.db.query("SELECT * FROM user WHERE id = ?", [id]);
        return res[0];
    };

    getUserByName = async (username) => {
        let res = await this.db.query("SELECT * FROM user WHERE username = ?", [username]);
        return res[0];
    };

    /**
     * @returns the user if username and password match, otherwise undefined
     */
    authenticate = async (username, password) => {
        let user = await this.getUserByName(username);
        let valid = await verifyPassword(password, user ? user.password_hash : await dummyHash);
        return user && valid ? user : undefined;
    };

    /**
     * @returns {Promise<boolean>} false if the username is already taken
     */
    createUser = async (user) => {
        let now = Date.now();
        let record = {
            username: user.username,
            email: user.email || null,
            given_name: user.given_name || null,
            family_name: user.family_name || null,
            password_hash: await hashPassword(user.password),
            password_changed: now,
            role: user.role,
            creation_date: now
        };
        try {
            await this.db.query("INSERT INTO user SET ?", [record]);
            return true;
        } catch (e) {
            if (e.code === 'ER_DUP_ENTRY') {
                return false;
            }
            throw e;
        }
    };

    /**
     * Sets a new password and deletes all sessions of the user
     * @returns {Promise<number>} timestamp of the change
     */
    setPassword = async (id, password) => {
        let now = Date.now();
        let record = {password_hash: await hashPassword(password), password_changed: now};
        await this.db.transaction(async (query) => {
            await query("UPDATE user SET ? WHERE id = ?", [record, id]);
            await query("DELETE FROM session WHERE user_id = ?", [id]);
        });
        return now;
    };

    setRole = (id, role) => {
        return this.db.query("UPDATE user SET role = ? WHERE id = ?", [role, id]);
    };

    deleteUser = (id) => {
        return this.db.query("DELETE FROM user WHERE id = ?", [id]);
    };
}

module.exports = UserHandler;
