"use strict";

const { UserError } = require('../errors');
const { parseId } = require('../validation');

class BasicRoutes {
    constructor(dbHandler) {
        this.dbHandler = dbHandler;
    }

    index = async (req, res) => {
        res.render('index', {dishes: await this.dbHandler.dishHandler.getLatestDishes()});
    };

    browse = async (req, res) => {
        let search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
        res.render('browse', {
            search: search,
            result: await this.dbHandler.dishHandler.findDishes({search: search}, parseId(req.query.page) || 1)
        });
    };

    categories = async (req, res) => {
        res.render('categories', {categories: await this.dbHandler.categoryHandler.getCategories()});
    };

    category = async (req, res) => {
        let category = await this.dbHandler.categoryHandler.getCategory(parseId(req.params.category));
        if (!category) {
            throw new UserError(404, 'Diese Kategorie gibt es nicht.');
        }
        res.render('category', {
            category: category,
            current: undefined,
            subCategories: await this.dbHandler.categoryHandler.getSubCategories(category.id),
            result: await this.dbHandler.dishHandler.findDishes({category: category.id}, parseId(req.query.page) || 1)
        });
    };

    subCategory = async (req, res) => {
        let current = await this.dbHandler.categoryHandler.getSubCategory(parseId(req.params.subcategory));
        if (!current || current.category_id !== parseId(req.params.category)) {
            throw new UserError(404, 'Diese Kategorie gibt es nicht.');
        }
        res.render('category', {
            category: await this.dbHandler.categoryHandler.getCategory(current.category_id),
            current: current,
            subCategories: await this.dbHandler.categoryHandler.getSubCategories(current.category_id),
            result: await this.dbHandler.dishHandler.findDishes({subCategory: current.id}, parseId(req.query.page) || 1)
        });
    };
}

module.exports = BasicRoutes;
