"use strict";

const crypto = require('crypto');
const { promisify } = require('util');
const session = require('express-session');

const DAY = 24 * 60 * 60 * 1000;
const DEFAULT_TTL_DAYS = 180;

const hash = (sid) => crypto.createHash('sha256').update(sid).digest('hex');

/**
 * Keeps the sessions in the database, so users stay logged in after a restart.
 * Only the hash of the session id is stored: a leaked database does not reveal usable cookies.
 *
 * A session which has been loaded is only changed by a plain UPDATE. So a concurrent request
 * cannot bring back a session that has just been logged out.
 */
class DatabaseSessionStore extends session.Store {

    /**
     * @param query function to run a database query
     */
    constructor(query) {
        super();
        this.query = query;
    }

    get = (sid, callback) => {
        this.query("SELECT data FROM session WHERE id_hash = ? AND expires_at > ?", [hash(sid), Date.now()])
            .then((rows) => rows.length ? {...JSON.parse(rows[0].data), stored: true} : null)
            .then((data) => callback(null, data), callback);
    };

    set = (sid, data, callback = () => {}) => {
        let json = JSON.stringify(data);
        let expires = new Date(data.cookie.expires).getTime();
        let result = data.stored
            ? this.query("UPDATE session SET data = ?, expires_at = ? WHERE id_hash = ?", [json, expires, hash(sid)])
            // express-session may save a new session twice
            : this.query("REPLACE INTO session (id_hash, user_id, data, creation_date, expires_at) VALUES (?, ?, ?, ?, ?)",
                [hash(sid), data.userId ?? null, json, Date.now(), expires]);
        result.then(() => callback(null), callback);
    };

    destroy = (sid, callback = () => {}) => {
        this.query("DELETE FROM session WHERE id_hash = ?", [hash(sid)]).then(() => callback(null), callback);
    };
}

const cookieName = (secure) => secure ? '__Host-ezcooking' : 'ezcooking';

/**
 * Creates the session middleware with separate cookies for http and https: a secure cookie is never
 * sent via http, and a http response cannot replace a secure cookie of the same name.
 *
 * express-session attaches the cookie options to the store, so each variant needs its own store.
 */
const createSessions = ({ query, secret, ttlDays = DEFAULT_TTL_DAYS }) => {
    const create = (secure) => session({
        name: cookieName(secure),
        secret: secret,
        store: new DatabaseSessionStore(query),
        resave: false,
        saveUninitialized: false,
        // sameSite blocks cross-site POST requests
        cookie: {httpOnly: true, sameSite: 'lax', path: '/', secure: secure, maxAge: ttlDays * DAY}
    });
    const https = create(true);
    const http = create(false);
    return (req, res, next) => (req.secure ? https : http)(req, res, next);
};

/**
 * Assigns the user to a new session id, which prevents session fixation. It is stored before responding.
 */
const startSession = async (req, userId, passwordChanged) => {
    await promisify(req.session.regenerate).call(req.session);
    req.session.userId = userId;
    req.session.passwordChanged = passwordChanged;
    req.session.renewedAt = Date.now();
    await promisify(req.session.save).call(req.session);
};

/**
 * Active users stay logged in: any change of the session extends it, this happens at most once a day
 */
const renewSession = (req) => {
    if (Date.now() - req.session.renewedAt > DAY) {
        req.session.renewedAt = Date.now();
    }
};

const endSession = async (req, res) => {
    await promisify(req.session.destroy).call(req.session);
    res.clearCookie(cookieName(req.secure), {path: '/', httpOnly: true, sameSite: 'lax', secure: req.secure});
};

const deleteExpiredSessions = (query) => query("DELETE FROM session WHERE expires_at < ?", [Date.now()]);

module.exports = { createSessions, startSession, renewSession, endSession, deleteExpiredSessions };
