"use strict";

const express = require('express');
const { rateLimit } = require('express-rate-limit');

const AuthMiddleware = require('./middleware/authMiddleware');
const BasicRoutes = require('./router/basicRoutes');
const AdminRoutes = require('./router/adminRoutes');
const UserRoutes = require('./router/userRoutes');
const DishRoutes = require('./router/dishRoutes');

module.exports = ({ dbHandler, images }) => {
    const router = express.Router();
    const auth = new AuthMiddleware(dbHandler);
    const basic = new BasicRoutes(dbHandler);
    const admin = new AdminRoutes(dbHandler, images);
    const user = new UserRoutes(dbHandler);
    const dish = new DishRoutes(dbHandler, images);

    // Slow down password guessing, only failed logins are counted
    const loginLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        skipSuccessfulRequests: true,
        handler: user.loginLimitReached
    });

    // Load the user of the current session for all routes
    router.use(auth.loadUser);

    // Authentication
    router.get('/login', user.getLogin);
    router.post('/login', loginLimiter, user.login);
    router.post('/logout', user.logout);

    // Public pages
    router.get('/', basic.index);
    router.get('/browse', basic.browse);
    router.get('/category', basic.categories);
    router.get('/category/:category', basic.category);
    router.get('/category/:category/sub/:subcategory', basic.subCategory);

    // Dishes, uploads are only read after the permission check
    router.get('/dish', auth.requireUser, dish.addDish);
    router.post('/dish', auth.requireUser, images.upload, dish.createDish);
    router.get('/dish/:id', dish.loadDish, dish.getDish);
    router.get('/dish/:id/edit', auth.requireUser, dish.loadDish, dish.requireOwnerOrAdmin, dish.editDish);
    router.post('/dish/:id', auth.requireUser, dish.loadDish, dish.requireOwnerOrAdmin, images.upload, dish.updateDish);
    router.post('/dish/:id/delete', auth.requireUser, dish.loadDish, dish.requireOwner, dish.deleteDish);
    router.post('/dish/:id/assign', auth.requireAdmin, dish.loadDish, dish.assignDish);

    // User pages
    router.get('/myDishes', auth.requireUser, dish.getMyDishes);
    router.get('/user/:username', auth.requireUser, user.getUserInformation);
    router.get('/settings', auth.requireUser, user.getSettings);
    router.post('/settings/password', auth.requireUser, user.changePassword);

    // Administration
    router.use('/admin', auth.requireAdmin);
    router.get('/admin', admin.getUsers);
    router.get('/admin/users/new', admin.newUser);
    router.post('/admin/users', admin.createUser);
    router.get('/admin/users/:id', admin.loadAccount, admin.getUser);
    router.post('/admin/users/:id/password', admin.loadAccount, admin.setUserPassword);
    router.post('/admin/users/:id/role', admin.loadAccount, admin.setUserRole);
    router.post('/admin/users/:id/delete', admin.loadAccount, admin.deleteUser);

    router.get('/admin/categories', admin.getCategories);
    router.get('/admin/categories/new', admin.newCategory);
    router.post('/admin/categories', images.upload, admin.createCategory);
    router.get('/admin/categories/:id', admin.loadCategory, admin.getCategory);
    router.post('/admin/categories/:id', admin.loadCategory, images.upload, admin.updateCategory);
    router.post('/admin/categories/:id/delete', admin.loadCategory, admin.deleteCategory);
    router.get('/admin/categories/:id/subcategories/new', admin.loadCategory, admin.newSubCategory);
    router.post('/admin/categories/:id/subcategories', admin.loadCategory, images.upload, admin.createSubCategory);
    router.get('/admin/subcategories/:id', admin.loadSubCategory, admin.getSubCategory);
    router.post('/admin/subcategories/:id', admin.loadSubCategory, images.upload, admin.updateSubCategory);
    router.post('/admin/subcategories/:id/delete', admin.loadSubCategory, admin.deleteSubCategory);

    return router;
};
