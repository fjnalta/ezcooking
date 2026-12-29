"use strict";

// Generic Imports
const express = require('express');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');

// Setup Express Router
const router = express.Router();

// Configure Upload Destination
const upload = multer({dest: 'public/uploads/'});

// Import DbHandler
const dbHandler = new (require('./dbHandler'));

// Import Routes
const basicRoutes = new (require('./router/basicRoutes'))(dbHandler);
const adminRoutes = new (require('./router/adminRoutes'))(dbHandler);
const userRoutes = new (require('./router/userRoutes'))(dbHandler);
const dishRoutes = new (require('./router/dishRoutes'))(dbHandler);
const dataRoutes = new (require('./router/dataRoutes'))(dbHandler);

// Import Middleware
const asyncHandler = require('./middleware/asyncHandler');
const authMiddleware = new (require('./middleware/authMiddleware'))(dbHandler);
const inputMiddleware = new (require('./middleware/inputMiddleware'));
// TODO - implement captchaMiddleware
const captchaMiddleware = new (require('./middleware/captchaMiddleware'));

// Slow down password guessing, only failed logins are counted
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    handler: userRoutes.loginLimitReached
});

// Build search index on startup, the file is not part of the repository
dishRoutes.generateSearchJson();

// Load the user of the current session for all routes
router.use(asyncHandler(authMiddleware.loadUser));

// Authentication Routes
router.get('/login', userRoutes.getLogin);
router.post('/login', loginLimiter, asyncHandler(userRoutes.login));
router.post('/logout', userRoutes.logout);

// Basic Routes
router.get('/', asyncHandler(basicRoutes.index));
router.get('/error', asyncHandler(basicRoutes.error));

// Public Routes
router.get('/browse', asyncHandler(basicRoutes.browse));
router.get('/category', asyncHandler(basicRoutes.categories));
router.get('/category/:category', asyncHandler(dishRoutes.getSubCategories));
router.get('/category/:category/sub/:subcategory', asyncHandler(dishRoutes.getDishesFromSubCategory));
router.get('/dish', authMiddleware.checkUserPermissions, asyncHandler(dishRoutes.addDish));
router.get('/dish/:id', asyncHandler(dishRoutes.getDish));
router.get('/dish/:id/edit', authMiddleware.checkUserPermissions, asyncHandler(authMiddleware.checkUserDishPermissions), asyncHandler(dishRoutes.editDish));

// User Routes
router.get('/myDishes', authMiddleware.checkUserPermissions, asyncHandler(dishRoutes.getDishes));
router.get('/settings', authMiddleware.checkUserPermissions, asyncHandler(userRoutes.getSettings));
router.post('/settings/password', authMiddleware.checkUserPermissions, asyncHandler(userRoutes.changePassword));
router.get('/user/:id', authMiddleware.checkUserPermissions, asyncHandler(userRoutes.getUserInformation));

router.post('/dish', authMiddleware.checkUserPermissions, upload.single('data'), asyncHandler(dishRoutes.createDish));
router.post('/dish/:id', authMiddleware.checkUserPermissions, asyncHandler(authMiddleware.checkUserDishPermissions), upload.single('data'), asyncHandler(dishRoutes.updateDish));

router.delete('/dish/:id', authMiddleware.checkUserPermissions, asyncHandler(authMiddleware.checkUserDishPermissions), asyncHandler(dishRoutes.deleteDish));

// Admin Routes
router.get('/admin', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.getAdmin));
router.post('/admin/users', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.createUser));
router.post('/admin/users/:id(\\d+)/password', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.rejectOwnAccount), asyncHandler(adminRoutes.setUserPassword));
router.post('/admin/users/:id(\\d+)/role', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.rejectOwnAccount), asyncHandler(adminRoutes.setUserRole));
router.post('/admin/users/:id(\\d+)/delete', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.rejectOwnAccount), asyncHandler(adminRoutes.deleteUser));
// TODO - this is POST
router.get('/dish/:id/assign', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, asyncHandler(adminRoutes.setDishOwner));

router.post('/category', authMiddleware.checkUserPermissions, authMiddleware.checkAdminPermission, upload.single('data'), inputMiddleware.handleAddCategoryInput, asyncHandler(adminRoutes.addCategory));

// Data Routes
// TODO - move to backend
router.get('/units', authMiddleware.checkUserPermissions, asyncHandler(dataRoutes.getUnits));
router.get('/ingredients/:id', authMiddleware.checkUserPermissions, asyncHandler(dataRoutes.getIngredients));

module.exports = router;