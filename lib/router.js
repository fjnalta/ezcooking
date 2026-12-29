"use strict";

// Generic Imports
const express = require('express');
const multer = require('multer');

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
const keycloakMiddleware = new (require('./middleware/keycloakMiddleware'))(dbHandler);
const inputMiddleware = new (require('./middleware/inputMiddleware'));
// TODO - implement captchaMiddleware
const captchaMiddleware = new (require('./middleware/captchaMiddleware'));

// Build search index on startup, the file is not part of the repository
dishRoutes.generateSearchJson();

// Basic Routes
router.get('/', asyncHandler(basicRoutes.index));
router.get('/error', asyncHandler(basicRoutes.error));

// Public Routes
router.get('/browse', asyncHandler(basicRoutes.browse));
router.get('/category', asyncHandler(basicRoutes.categories));
router.get('/category/:category', asyncHandler(dishRoutes.getSubCategories));
router.get('/category/:category/sub/:subcategory', asyncHandler(dishRoutes.getDishesFromSubCategory));
router.get('/dish', keycloakMiddleware.checkUserPermissions, asyncHandler(dishRoutes.addDish));
router.get('/dish/:id', asyncHandler(dishRoutes.getDish));
router.get('/dish/:id/edit', keycloakMiddleware.checkUserPermissions, asyncHandler(keycloakMiddleware.checkUserDishPermissions), asyncHandler(dishRoutes.editDish));

// User Routes
router.get('/myDishes', keycloakMiddleware.checkUserPermissions, asyncHandler(dishRoutes.getDishes));
router.get('/settings', keycloakMiddleware.checkUserPermissions, asyncHandler(userRoutes.getSettings));
router.get('/user/:id', keycloakMiddleware.checkUserPermissions, asyncHandler(userRoutes.getUserInformation));

router.post('/dish', keycloakMiddleware.checkUserPermissions, upload.single('data'), asyncHandler(dishRoutes.createDish));
router.post('/dish/:id', keycloakMiddleware.checkUserPermissions, asyncHandler(keycloakMiddleware.checkUserDishPermissions), upload.single('data'), asyncHandler(dishRoutes.updateDish));

router.delete('/dish/:id', keycloakMiddleware.checkUserPermissions, asyncHandler(keycloakMiddleware.checkUserDishPermissions), asyncHandler(dishRoutes.deleteDish));

// Admin Routes
router.get('/admin', keycloakMiddleware.checkUserPermissions, keycloakMiddleware.checkAdminPermission, asyncHandler(adminRoutes.getAdmin));
// TODO - this is POST
router.get('/dish/:id/assign', keycloakMiddleware.checkUserPermissions, keycloakMiddleware.checkAdminPermission, asyncHandler(adminRoutes.setDishOwner));

router.post('/category', upload.single('data'), keycloakMiddleware.checkUserPermissions, keycloakMiddleware.checkAdminPermission, inputMiddleware.handleAddCategoryInput, asyncHandler(adminRoutes.addCategory));

// Data Routes
// TODO - move to backend
router.get('/units', keycloakMiddleware.checkUserPermissions, asyncHandler(dataRoutes.getUnits));
router.get('/ingredients/:id', keycloakMiddleware.checkUserPermissions, asyncHandler(dataRoutes.getIngredients));

module.exports = router;