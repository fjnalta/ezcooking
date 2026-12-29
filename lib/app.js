"use strict";

const crypto = require('crypto');
const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const { MulterError } = require('multer');

const DbHandler = require('./dbHandler');
const { UserError } = require('./errors');
const icon = require('./icons');
const { ImageStore, dishImage, categoryImage } = require('./images');
const createRouter = require('./router');

const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

/**
 * Creates the app without starting a server
 * @param config content of config.json
 */
module.exports = (config) => {
    const app = express();
    const dbHandler = new DbHandler(config.mysql);
    const images = new ImageStore(path.resolve(ROOT, config.env.uploadDir || 'public/uploads'));

    // reverse proxy configuration
    app.set('trust proxy', '127.0.0.1');

    // Use EJS as View Engine
    app.set('view engine', 'ejs');
    app.set('views', path.join(ROOT, 'views'));
    Object.assign(app.locals, {
        about: config.runtime.about,
        icon: icon,
        dishImage: dishImage,
        categoryImage: categoryImage,
        formatDate: (timestamp) => new Date(timestamp).toLocaleDateString('de-DE', {day: 'numeric', month: 'long', year: 'numeric'})
    });

    // the rich text editor adds a style element, which needs a nonce
    app.use((req, res, next) => {
        res.locals.nonce = crypto.randomBytes(16).toString('base64');
        next();
    });
    app.use(helmet({
        contentSecurityPolicy: {
            useDefaults: false,
            directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'", (req, res) => "'nonce-" + res.locals.nonce + "'"],
                imgSrc: ["'self'", 'data:', 'blob:'],
                objectSrc: ["'none'"],
                baseUri: ["'none'"],
                formAction: ["'self'"],
                frameAncestors: ["'none'"]
            }
        },
        // the reverse proxy is responsible for https, the app also has to work via http in a local network
        strictTransportSecurity: false,
        crossOriginOpenerPolicy: false,
        originAgentCluster: false
    }));

    // static files
    app.get('/uploads/:name', images.serve);
    app.use('/vendor/trix', express.static(path.join(ROOT, 'node_modules/trix/dist')));
    app.use(express.static(PUBLIC_DIR));

    app.use(express.urlencoded({extended: false}));

    // setup express session
    app.use(session({
        secret: config.env.sessionSecret,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            // blocks cross-site POST requests
            sameSite: 'lax',
            // only send the cookie via https, if the login happened via https
            secure: 'auto',
            maxAge: 7 * 24 * 60 * 60 * 1000
        }
    }));

    // messages which are shown once on the next page
    app.use((req, res, next) => {
        res.locals.path = req.path;
        res.locals.flash = req.session.flash;
        if (req.session.flash) {
            delete req.session.flash;
        }
        res.flash = (type, message) => {
            req.session.flash = {type: type, message: message};
        };
        next();
    });

    app.use(createRouter({dbHandler: dbHandler, images: images}));

    app.use((req, res) => {
        throw new UserError(404, 'Diese Seite gibt es nicht.');
    });

    // handle errors of all routes
    app.use((err, req, res, next) => {
        if (res.headersSent) {
            return next(err);
        }
        let status = err.status || 500;
        let message = err.message;
        if (err instanceof MulterError) {
            status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
            message = err.code === 'LIMIT_FILE_SIZE' ? 'Das Bild darf höchstens 15 MB groß sein.' : 'Die Anfrage ist ungültig.';
        } else if (!(err instanceof UserError)) {
            message = status < 500 ? 'Die Anfrage ist ungültig.' : 'Da ist etwas schiefgelaufen. Bitte versuche es noch einmal.';
            if (status >= 500) {
                console.error(req.method + ' ' + req.path, err);
            }
        }

        res.status(status);
        if (req.accepts(['html', 'json']) === 'json') {
            res.json({error: message});
        } else {
            // the error may have happened before these were set
            res.render('error', {user: undefined, flash: undefined, path: req.path, ...res.locals, message: message});
        }
    });

    return {app: app, dbHandler: dbHandler};
};
