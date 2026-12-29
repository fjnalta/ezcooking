"use strict";

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { UserError } = require('./errors');

const PLACEHOLDER = '/img/placeholder.svg';
const MIME_TYPES = {jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp'};
// images uploaded by older versions do not have a file extension
const UPLOAD_NAME = /^[0-9a-f]{32}(\.(jpg|png|gif|webp))?$/;

/**
 * Detects the image type by content, as file name and mime type are chosen by the client
 * @returns {string|undefined} file extension
 */
const detectType = (buffer) => {
    if (buffer.length < 12) {
        return undefined;
    }
    if (buffer.readUIntBE(0, 3) === 0xffd8ff) {
        return 'jpg';
    }
    if (buffer.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n') {
        return 'png';
    }
    if (/^GIF8[79]a$/.test(buffer.toString('latin1', 0, 6))) {
        return 'gif';
    }
    if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') {
        return 'webp';
    }
    return undefined;
};

const isUpload = (name) => UPLOAD_NAME.test(name || '');

/** URL of a dish image */
const dishImage = (name) => isUpload(name) ? '/uploads/' + name : PLACEHOLDER;

/**
 * URL of a category image, which is either uploaded or part of the repository
 * @param folder categories or subCategories
 */
const categoryImage = (name, folder) => {
    if (isUpload(name)) {
        return '/uploads/' + name;
    }
    return name && name !== 'no_image' ? '/img/' + folder + '/' + encodeURIComponent(name) : PLACEHOLDER;
};

class ImageStore {

    constructor(directory) {
        this.directory = path.resolve(directory);
        fs.mkdirSync(this.directory, {recursive: true});

        // the file stays in memory until it is known to be an image
        this.upload = multer({
            storage: multer.memoryStorage(),
            limits: {fileSize: 15 * 1024 * 1024, files: 1}
        }).single('image');
    }

    /**
     * @param file uploaded file of multer or undefined
     * @returns {Promise<string|undefined>} name of the stored image, undefined without an upload
     */
    save = async (file) => {
        if (!file || file.size === 0) {
            return undefined;
        }
        let type = detectType(file.buffer);
        if (!type) {
            throw new UserError(400, 'Das Bild muss eine JPEG-, PNG-, GIF- oder WebP-Datei sein.');
        }
        let name = crypto.randomBytes(16).toString('hex') + '.' + type;
        await fs.promises.writeFile(path.join(this.directory, name), file.buffer);
        return name;
    };

    /**
     * Deletes an uploaded image, images of the repository are kept
     */
    remove = async (name) => {
        if (!isUpload(name)) {
            return;
        }
        try {
            await fs.promises.unlink(path.join(this.directory, name));
        } catch (e) {
            if (e.code !== 'ENOENT') {
                console.error('Error deleting image', e);
            }
        }
    };

    /**
     * Stores the uploaded image and passes its name to the callback, which updates the database.
     * Afterwards the image which is no longer needed is deleted.
     * @param currentImage image which is replaced by the upload
     */
    replace = async (file, currentImage, callback) => {
        let name = await this.save(file);
        let result;
        try {
            result = await callback(name);
        } catch (e) {
            await this.remove(name);
            throw e;
        }
        if (name) {
            await this.remove(currentImage);
        }
        return result;
    };

    /**
     * Route handler for uploaded images. Missing files are replaced by a placeholder.
     */
    serve = async (req, res, next) => {
        if (!isUpload(req.params.name)) {
            return next();
        }
        let file = path.join(this.directory, req.params.name);
        let type;
        try {
            let handle = await fs.promises.open(file);
            try {
                let { buffer } = await handle.read(Buffer.alloc(12), 0, 12, 0);
                type = detectType(buffer);
            } finally {
                await handle.close();
            }
        } catch (e) {
            if (e.code !== 'ENOENT') {
                throw e;
            }
        }
        if (!type) {
            res.set('Cache-Control', 'no-store');
            return res.sendFile(path.join(__dirname, '../public', PLACEHOLDER), {cacheControl: false});
        }
        // names are random, so an image never changes
        res.type(MIME_TYPES[type]).sendFile(file, {maxAge: '30d', immutable: true});
    };
}

module.exports = { ImageStore, detectType, dishImage, categoryImage };
