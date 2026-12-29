"use strict";

// Regenerates the app icons from public/img/logo.svg: node scripts/makeIcons.js
const fs = require('fs');
const path = require('path');
const launchBrowser = require('./browser');

const PUBLIC_DIR = path.join(__dirname, '../public');

// iOS does not support transparency and rounds the corners itself.
// Maskable icons may be cropped to a circle, so the logo stays inside the safe zone.
const ICONS = [
    {file: 'icon-192.png', size: 192, logo: 184},
    {file: 'icon-512.png', size: 512, logo: 492},
    {file: 'icon-maskable-192.png', size: 192, logo: 124, background: '#f2f2f2'},
    {file: 'icon-maskable-512.png', size: 512, logo: 330, background: '#f2f2f2'},
    {file: 'apple-touch-icon.png', size: 180, logo: 146, background: '#f2f2f2'}
];

(async () => {
    const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(PUBLIC_DIR, 'img/logo.svg')).toString('base64');
    const browser = await launchBrowser();
    try {
        const page = await browser.newPage();
        for (const { file, size, logo: height, background = 'transparent' } of ICONS) {
            await page.setViewport({width: size, height: size});
            await page.setContent('<body style="margin:0;height:100vh;display:grid;place-items:center;background:' + background + '">' +
                '<img src="' + logo + '" height="' + height + '"></body>');
            await page.screenshot({path: path.join(PUBLIC_DIR, 'icons', file), omitBackground: true});
        }
    } finally {
        await browser.close();
    }
})();
