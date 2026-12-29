"use strict";

const { UserError } = require('./errors');

// The type checks also reject objects, which the body parser creates for input like "username[a]=b"
const isValidUsername = (value) => typeof value === 'string' && /^[A-Za-z0-9._-]{2,30}$/.test(value);

const isValidPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 128;

const isValidRole = (value) => value === 'user' || value === 'admin';

/**
 * @returns {string|null} trimmed text or null if the input is empty or not a string
 */
const optionalText = (value) => typeof value === 'string' && value.trim() ? value.trim().slice(0, 255) : null;

/**
 * @throws UserError with the given message if the input is empty
 */
const requiredText = (value, message) => {
    let text = optionalText(value);
    if (!text) {
        throw new UserError(400, message);
    }
    return text;
};

/**
 * @returns {number|undefined} positive integer, otherwise undefined
 */
const parseId = (value) => /^[1-9]\d{0,8}$/.test(String(value)) ? Number(value) : undefined;

/**
 * Limits a redirect target to pages of this app
 * @returns {string} path or "/" if the target is invalid
 */
const localUrl = (value) => {
    const base = 'http://localhost';
    if (typeof value !== 'string' || !URL.canParse(value, base)) {
        return '/';
    }
    let url = new URL(value, base);
    // a path starting with two slashes would be another host
    return url.origin === base && !url.pathname.startsWith('//') ? url.pathname + url.search : '/';
};

module.exports = { isValidUsername, isValidPassword, isValidRole, optionalText, requiredText, parseId, localUrl };
