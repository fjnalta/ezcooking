"use strict";

const parseDish = require('../dishInput');
const { UserError } = require('../errors');
const { cleanHtml } = require('../recipeHtml');
const { parseId } = require('../validation');

class DishRoutes {
    constructor(dbHandler, images) {
        this.dbHandler = dbHandler;
        this.images = images;
    }

    /**
     * Loads the dish of the url into req.dish
     */
    loadDish = async (req, res, next) => {
        let id = parseId(req.params.id);
        req.dish = id && await this.dbHandler.dishHandler.getDish(id);
        if (!req.dish) {
            throw new UserError(404, 'Dieses Rezept gibt es nicht.');
        }
        next();
    };

    isOwner = (req, res) => res.locals.user !== undefined && res.locals.user.username === req.dish.creator;

    requireOwner = (req, res, next) => {
        if (!this.isOwner(req, res)) {
            throw new UserError(403, 'Dieses Rezept gehört dir nicht.');
        }
        next();
    };

    requireOwnerOrAdmin = (req, res, next) => {
        if (!res.locals.user.isAdmin) {
            return this.requireOwner(req, res, next);
        }
        next();
    };

    getDish = (req, res) => {
        res.render('dish', {
            dish: {...req.dish, preparation: cleanHtml(req.dish.preparation)},
            isOwner: this.isOwner(req, res)
        });
    };

    getMyDishes = async (req, res) => {
        res.render('my-dishes', {dishes: await this.dbHandler.dishHandler.getDishesOfUser(res.locals.user.username)});
    };

    addDish = (req, res) => {
        return this.renderForm(res, {id: undefined, name: '', short_description: '', duration: '', preparation: '', image_name: null, categories: [], ingredients: []});
    };

    editDish = (req, res) => {
        return this.renderForm(res, {...req.dish, preparation: cleanHtml(req.dish.preparation)});
    };

    renderForm = async (res, dish) => {
        res.render('dish-form', {
            dish: dish,
            categories: await this.dbHandler.categoryHandler.getCategoryTree(),
            units: await this.dbHandler.dishHandler.getUnits()
        });
    };

    createDish = async (req, res) => {
        let dish = parseDish(req.body);
        let id = await this.images.replace(req.file, undefined, (imageName) =>
            this.dbHandler.dishHandler.createDish(dish, imageName || null, res.locals.user.username));
        res.status(201).json({url: '/dish/' + id});
    };

    updateDish = async (req, res) => {
        let dish = parseDish(req.body);
        await this.images.replace(req.file, req.dish.image_name, (imageName) =>
            this.dbHandler.dishHandler.updateDish(req.dish.id, dish, imageName, res.locals.user.username));
        res.json({url: '/dish/' + req.dish.id});
    };

    deleteDish = async (req, res) => {
        await this.dbHandler.dishHandler.deleteDish(req.dish.id);
        await this.images.remove(req.dish.image_name);
        res.flash('success', '„' + req.dish.name + '“ wurde gelöscht.');
        res.redirect('/myDishes');
    };

    assignDish = async (req, res) => {
        await this.dbHandler.dishHandler.setDishOwner(req.dish.id, res.locals.user.username);
        res.flash('success', 'Das Rezept gehört jetzt dir.');
        res.redirect('/dish/' + req.dish.id);
    };
}

module.exports = DishRoutes;
