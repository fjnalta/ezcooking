const express = require('express');
const session = require('express-session');

const bodyParser = require('body-parser');
const path = require('path');

const config = require('./config');

const router = require('./lib/router');

// reference express app
const app = express();

// configure webserver
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));
app.use(express.static(path.join(__dirname, config.env.webContentDir)));

// uploads are not part of the repository, show a placeholder for missing images
app.use('/uploads', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.sendFile(path.join(__dirname, config.env.webContentDir, 'uploads/no_image'), {cacheControl: false});
});

// Use EJS as View Engine
app.set('view engine','ejs');
app.set('views',path.join(__dirname, 'views'));

// reverse proxy configuration
app.set('trust proxy', '127.0.0.1');

// setup static path
app.use('/node_modules', express.static('node_modules'));

// setup express session
app.use(session({
    secret: config.env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        // blocks cross-site POST and DELETE requests
        sameSite: 'lax',
        // only send the cookie via https, if the login happened via https
        secure: 'auto',
        maxAge: 7 * 24 * 60 * 60 * 1000
    }
}));

// setup public router
app.use('/', router);

// handle errors of all routes
app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) {
        return next(err);
    }
    res.status(err.status || 500);
    if (req.method !== 'GET') {
        return res.end();
    }
    res.render('errors/serverError', {
        session: res.auth,
        runtime: config.runtime
    });
});

// start server
app.listen(config.env.port,function () {
    console.log('Server started at Port ' + config.env.port);
});