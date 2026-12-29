# ezCooking

## Overview


## Installation
### Prerequisites
- nodejs >= 18
- npm
- mysql-server

### Dev-Preparation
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

## Documentation
- [Installation](doc/Installation.md)
- [Routes](doc/Routes.md)

## About