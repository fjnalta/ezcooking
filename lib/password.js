"use strict";

const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

/**
 * Hashes a password with a random salt
 * @returns {Promise<string>} salt and key, both hex encoded and separated by a colon
 */
const hashPassword = async (password) => {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(password, salt, KEY_LENGTH);
    return salt.toString('hex') + ':' + key.toString('hex');
};

const verifyPassword = async (password, hash) => {
    const [salt, key] = hash.split(':').map((part) => Buffer.from(part, 'hex'));
    return crypto.timingSafeEqual(key, await scrypt(password, salt, KEY_LENGTH));
};

module.exports = { hashPassword, verifyPassword };
