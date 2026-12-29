"use strict";

const { UserError } = require('../errors');
const { isValidUsername, isValidPassword, isValidRole, optionalText, requiredText, parseId } = require('../validation');

const PASSWORD_RULE = 'Das Passwort muss 8 bis 128 Zeichen lang sein.';
const NAME_REQUIRED = 'Bitte gib einen Namen ein.';

class AdminRoutes {
    constructor(dbHandler, images) {
        this.dbHandler = dbHandler;
        this.images = images;
    }

    /**
     * Wraps a handler of a form: invalid input leads back to the form together with the message
     * @param getFormUrl returns the url of the form
     */
    form = (getFormUrl, handler) => async (req, res) => {
        try {
            await handler(req, res);
        } catch (e) {
            if (!(e instanceof UserError)) {
                throw e;
            }
            res.flash('error', e.message);
            res.redirect(getFormUrl(req));
        }
    };

    // Users

    getUsers = async (req, res) => {
        res.render('admin/users', {users: await this.dbHandler.userHandler.getUsers()});
    };

    newUser = (req, res) => {
        res.render('admin/user-new');
    };

    createUser = this.form(() => '/admin/users/new', async (req, res) => {
        let { username, password, role } = req.body;
        if (!isValidUsername(username)) {
            throw new UserError(400, 'Der Benutzername muss 2 bis 30 Zeichen lang sein: Buchstaben ohne Umlaute, Ziffern, Punkt, Unterstrich und Bindestrich.');
        }
        if (!isValidPassword(password)) {
            throw new UserError(400, PASSWORD_RULE);
        }
        if (!isValidRole(role)) {
            throw new UserError(400, 'Ungültige Berechtigung.');
        }
        let created = await this.dbHandler.userHandler.createUser({
            username: username,
            password: password,
            role: role,
            email: optionalText(req.body.email),
            given_name: optionalText(req.body.givenName),
            family_name: optionalText(req.body.familyName)
        });
        if (!created) {
            throw new UserError(409, 'Der Benutzername ist bereits vergeben.');
        }
        res.flash('success', username + ' wurde angelegt.');
        res.redirect('/admin');
    });

    /**
     * Loads the user of the url into req.account. Admins manage their own account in the settings.
     * As they can neither demote nor delete themselves, at least one admin always remains.
     */
    loadAccount = async (req, res, next) => {
        let id = parseId(req.params.id);
        req.account = id && await this.dbHandler.userHandler.getUserById(id);
        if (!req.account) {
            throw new UserError(404, 'Diesen Benutzer gibt es nicht.');
        }
        if (id === res.locals.user.id) {
            throw new UserError(400, 'Dein eigenes Konto änderst du in den Einstellungen.');
        }
        next();
    };

    getUser = (req, res) => {
        res.render('admin/user', {account: req.account});
    };

    setUserPassword = this.form((req) => '/admin/users/' + req.account.id, async (req, res) => {
        if (!isValidPassword(req.body.password)) {
            throw new UserError(400, PASSWORD_RULE);
        }
        await this.dbHandler.userHandler.setPassword(req.account.id, req.body.password);
        res.flash('success', 'Das Passwort von ' + req.account.username + ' wurde geändert.');
        res.redirect('/admin');
    });

    setUserRole = this.form((req) => '/admin/users/' + req.account.id, async (req, res) => {
        if (!isValidRole(req.body.role)) {
            throw new UserError(400, 'Ungültige Berechtigung.');
        }
        await this.dbHandler.userHandler.setRole(req.account.id, req.body.role);
        res.flash('success', req.account.username + (req.body.role === 'admin' ? ' ist jetzt Admin.' : ' ist kein Admin.'));
        res.redirect('/admin');
    });

    deleteUser = async (req, res) => {
        await this.dbHandler.userHandler.deleteUser(req.account.id);
        res.flash('success', req.account.username + ' wurde gelöscht.');
        res.redirect('/admin');
    };

    // Categories

    getCategories = async (req, res) => {
        res.render('admin/categories', {categories: await this.dbHandler.categoryHandler.getCategories()});
    };

    newCategory = (req, res) => {
        res.render('admin/category', {category: undefined, subCategories: []});
    };

    loadCategory = async (req, res, next) => {
        let id = parseId(req.params.id);
        req.category = id && await this.dbHandler.categoryHandler.getCategory(id);
        if (!req.category) {
            throw new UserError(404, 'Diese Kategorie gibt es nicht.');
        }
        next();
    };

    getCategory = async (req, res) => {
        res.render('admin/category', {
            category: req.category,
            subCategories: await this.dbHandler.categoryHandler.getSubCategories(req.category.id)
        });
    };

    createCategory = this.form(() => '/admin/categories/new', async (req, res) => {
        let name = await this.parseCategoryName(req);
        let id = await this.images.replace(req.file, undefined, (imageName) =>
            this.dbHandler.categoryHandler.createCategory(name, imageName || null));
        res.flash('success', '„' + name + '“ wurde angelegt. Lege jetzt Unterkategorien an, denen Rezepte zugeordnet werden können.');
        res.redirect('/admin/categories/' + id);
    });

    updateCategory = this.form((req) => '/admin/categories/' + req.category.id, async (req, res) => {
        let name = await this.parseCategoryName(req);
        await this.images.replace(req.file, req.category.image_name, (imageName) =>
            this.dbHandler.categoryHandler.updateCategory(req.category.id, name, imageName));
        res.flash('success', '„' + name + '“ wurde gespeichert.');
        res.redirect('/admin/categories');
    });

    deleteCategory = this.form((req) => '/admin/categories/' + req.category.id, async (req, res) => {
        if (!await this.dbHandler.categoryHandler.deleteCategory(req.category.id)) {
            throw new UserError(409, 'Die Kategorie hat noch Unterkategorien. Lösche zuerst diese.');
        }
        await this.images.remove(req.category.image_name);
        res.flash('success', '„' + req.category.name + '“ wurde gelöscht.');
        res.redirect('/admin/categories');
    });

    parseCategoryName = async (req) => {
        let name = requiredText(req.body.name, NAME_REQUIRED);
        if (await this.dbHandler.categoryHandler.isCategoryNameTaken(name, req.category?.id)) {
            throw new UserError(409, 'Diese Kategorie gibt es bereits.');
        }
        return name;
    };

    // Subcategories

    newSubCategory = (req, res) => {
        res.render('admin/subcategory', {category: req.category, subCategory: undefined});
    };

    loadSubCategory = async (req, res, next) => {
        let id = parseId(req.params.id);
        req.subCategory = id && await this.dbHandler.categoryHandler.getSubCategory(id);
        if (!req.subCategory) {
            throw new UserError(404, 'Diese Unterkategorie gibt es nicht.');
        }
        next();
    };

    getSubCategory = (req, res) => {
        res.render('admin/subcategory', {
            category: {id: req.subCategory.category_id, name: req.subCategory.category},
            subCategory: req.subCategory
        });
    };

    createSubCategory = this.form((req) => '/admin/categories/' + req.category.id + '/subcategories/new', async (req, res) => {
        let name = await this.parseSubCategoryName(req, req.category.id);
        await this.images.replace(req.file, undefined, (imageName) =>
            this.dbHandler.categoryHandler.createSubCategory(req.category.id, name, imageName || null));
        res.flash('success', '„' + name + '“ wurde angelegt.');
        res.redirect('/admin/categories/' + req.category.id);
    });

    updateSubCategory = this.form((req) => '/admin/subcategories/' + req.subCategory.id, async (req, res) => {
        let name = await this.parseSubCategoryName(req, req.subCategory.category_id);
        await this.images.replace(req.file, req.subCategory.image_name, (imageName) =>
            this.dbHandler.categoryHandler.updateSubCategory(req.subCategory.id, name, imageName));
        res.flash('success', '„' + name + '“ wurde gespeichert.');
        res.redirect('/admin/categories/' + req.subCategory.category_id);
    });

    deleteSubCategory = this.form((req) => '/admin/subcategories/' + req.subCategory.id, async (req, res) => {
        if (!await this.dbHandler.categoryHandler.deleteSubCategory(req.subCategory.id)) {
            throw new UserError(409, 'Die Unterkategorie enthält noch Rezepte und kann deshalb nicht gelöscht werden.');
        }
        await this.images.remove(req.subCategory.image_name);
        res.flash('success', '„' + req.subCategory.name + '“ wurde gelöscht.');
        res.redirect('/admin/categories/' + req.subCategory.category_id);
    });

    parseSubCategoryName = async (req, categoryId) => {
        let name = requiredText(req.body.name, NAME_REQUIRED);
        if (await this.dbHandler.categoryHandler.isSubCategoryNameTaken(categoryId, name, req.subCategory?.id)) {
            throw new UserError(409, 'Diese Unterkategorie gibt es bereits.');
        }
        return name;
    };
}

module.exports = AdminRoutes;
