"use strict";

const sanitizeHtml = require('sanitize-html');

const OPTIONS = {
    allowedTags: ['p', 'div', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'pre', 'a'],
    allowedAttributes: {a: ['href', 'rel']},
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {a: sanitizeHtml.simpleTransform('a', {rel: 'noopener noreferrer nofollow'})}
};

/**
 * Removes everything from the preparation text which could execute scripts or break the layout.
 * Used before storing and before showing a recipe, as old recipes were stored unfiltered.
 */
const cleanHtml = (html) => {
    // recipes from before the rich text editor are plain text with line breaks
    if (!/<(p|div|ul|ol|h\d)\b/i.test(html)) {
        html = html.trim().replace(/\r?\n/g, '<br>');
    }
    return sanitizeHtml(html, OPTIONS);
};

/**
 * @returns {boolean} true if the html does not contain any visible text
 */
const isEmptyHtml = (html) => sanitizeHtml(html, {allowedTags: [], allowedAttributes: {}}).replace(/&nbsp;|\s/g, '') === '';

module.exports = { cleanHtml, isEmptyHtml };
