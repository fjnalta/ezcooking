# Installation
## Prerequisites
- nodejs >= 18
- npm
- mysql-server

## Dev-Preparation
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
- Create the user table in the existing database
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

- Admins create, delete and change users in the admin menu (`/admin`). There is no self-registration.
- Users change their own password in the settings (`/settings`).
- `npm run user:create -- <username>` resets the password if the user already exists.
- Recipes belong to the user whose username equals `dish.creator`. Create a user with the same name to
  give access to existing recipes.
- Sessions are kept in memory, so users have to log in again after a restart.

## Uploaded images
Recipe images are stored in `public/uploads/` and are not part of the repository or the database dump.
Copy them from a backup, otherwise a placeholder is shown.
