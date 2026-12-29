# Installation
## Prerequisites
- nodejs >= 22.12
- npm
- mysql-server

## Setup
- Clone git repository
```bash
git clone https://github.com/fjnalta/ezcooking.git
```
- Install npm modules
```bash
npm install
```
- Create the configuration and set the database credentials and a random `sessionSecret`
```bash
cp config.json.sample config.json
```
- Create the tables, existing tables and data are kept. This also happens on every start of the app.
```bash
npm run db:migrate
```
- Create the first admin, the generated password is printed
```bash
npm run user:create -- <username> --admin
```
- Start node server
```bash
npm start
```
- Access Webapp
```bash
http://localhost:3000
```

## User management
Users are stored in the table `user` of the application database. Passwords are hashed with scrypt.

- Admins create, delete and change users in the administration (`/admin`). There is no self-registration.
- Users change their own password in the settings (`/settings`).
- `npm run user:create -- <username>` resets the password if the user already exists.
- Recipes belong to the user whose username equals `dish.creator`. Create a user with the same name to
  give access to existing recipes.

## Sessions
Sessions are stored in the table `session`, so users stay logged in after a restart.

- A device is logged out after 180 days without use, set `env.sessionTtlDays` to change this. Every use
  extends the period, at most once a day.
- Only the hash of the session id is stored. Changing `sessionSecret` logs out all devices.
- Changing or resetting a password logs out all other devices of the user.
- Guests do not get a session. Expired sessions are deleted every 15 minutes.
- http and https use separate cookies. A reverse proxy has to run on the same computer and send
  `X-Forwarded-Proto`, otherwise the cookie is not marked as secure.

## Images
Uploaded images of recipes and categories are stored in `public/uploads/` (setting `env.uploadDir`). They are
neither part of the repository nor of a database dump, so include the directory in backups. A placeholder is
shown for missing images.

## Home screen of the iPhone
1. Open the app in Safari and tap the share symbol.
2. Select "Zum Home-Bildschirm".
3. Open ezCooking from the home screen and log in once, as the app does not share the login with Safari.

The iPhone has to reach the server, `localhost` only works on the computer itself. In the local network use
`http://<name or ip of the computer>:3000`. Android only offers the installation via HTTPS.

The icons are generated from `public/img/logo.svg` with `node scripts/makeIcons.js`.

## Security
- The instructions of recipes are HTML. `lib/recipeHtml.js` only lets harmless formatting through, both when
  storing and when showing a recipe.
- The content security policy in `lib/app.js` only allows scripts of the app itself.
- Uploads are checked by content and have to be JPEG, PNG, GIF or WebP.
