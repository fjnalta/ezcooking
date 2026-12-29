"use strict";

const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CANDIDATES = [
    process.env.CHROMIUM_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
];

/**
 * Starts the installed Chrome or Chromium without a window
 */
module.exports = () => {
    const executablePath = CANDIDATES.find((candidate) => candidate && fs.existsSync(candidate));
    if (!executablePath) {
        throw new Error('Chrome not found, set CHROMIUM_PATH');
    }
    return puppeteer.launch({executablePath: executablePath, headless: true});
};
