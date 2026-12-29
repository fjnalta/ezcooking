<p align="center"><img src="public/img/logo.svg" alt="" width="140"></p>

# ezCooking

Recipe collection with user accounts. The user interface is in German.

- **Recipes** with photo, ingredients and formatted instructions, sorted into categories
- **Search** for names, descriptions and ingredients
- **Administration** of users, categories and subcategories
- **Installable** on the home screen of iPhone, iPad and Android
- Light and dark mode in the design of the ezlife family, shared with [ezChecklist](https://github.com/fjnalta/ezchecklist)

Node.js, Express, EJS, MySQL and plain CSS/JavaScript without a build step.

## Installation
### Prerequisites
- nodejs >= 22.12
- npm
- mysql-server

### Setup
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

## Tests
```bash
npm test          # routes, permissions, validation, database
npm run test:e2e  # real browser, needs Chrome or Chromium
```
The tests start their own temporary database with the locally installed MySQL or MariaDB server and never use
the configured one. Set `TEST_DB_HOST` to use another server, see [test-db.sh](scripts/test-db.sh).

## Documentation
- [Installation](doc/Installation.md)
- [Routes](doc/Routes.md)

## License
[MIT](LICENSE). The Nunito font is licensed under the [SIL Open Font License](public/fonts/LICENSE.txt).
