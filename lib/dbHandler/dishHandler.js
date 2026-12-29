"use strict";

const PAGE_SIZE = 12;

class DishHandler {

    constructor(db) {
        this.db = db;
    }

    /**
     * Reads one page of the dishes matching all given filters, sorted by name
     * @param filter search (text), category (id), subCategory (id)
     * @param page requested page, limited to the available pages
     */
    findDishes = async ({ search, category, subCategory }, page) => {
        let conditions = [];
        let values = [];

        if (search) {
            let pattern = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
            conditions.push("(dish.name LIKE ? OR dish.short_description LIKE ? OR EXISTS (" +
                "SELECT 1 FROM dish_ingredients di JOIN ingredient i ON di.ingredient_id = i.id " +
                "WHERE di.dish_id = dish.id AND i.name LIKE ?))");
            values.push(pattern, pattern, pattern);
        }
        if (category) {
            conditions.push("EXISTS (SELECT 1 FROM dish_category dc WHERE dc.dish_id = dish.id AND dc.category_id = ?)");
            values.push(category);
        }
        if (subCategory) {
            conditions.push("EXISTS (SELECT 1 FROM dish_category dc WHERE dc.dish_id = dish.id AND dc.subcategory_id = ?)");
            values.push(subCategory);
        }

        let where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
        let total = (await this.db.query("SELECT COUNT(*) AS total FROM dish" + where, values))[0].total;
        let pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        let current = Math.min(page, pages);
        let dishes = await this.db.query(
            "SELECT id, name, duration, short_description, image_name FROM dish" + where + " ORDER BY name, id LIMIT ?, ?",
            [...values, (current - 1) * PAGE_SIZE, PAGE_SIZE]
        );
        return {dishes: dishes, total: total, page: current, pages: pages};
    };

    getLatestDishes = () => {
        return this.db.query("SELECT id, name, duration, short_description, image_name FROM dish ORDER BY creation_date DESC LIMIT 9");
    };

    getDishesOfUser = (username) => {
        return this.db.query("SELECT id, name, duration, short_description, image_name FROM dish WHERE creator = ? ORDER BY name", [username]);
    };

    /**
     * @returns dish with its categories and ingredients or undefined
     */
    getDish = async (id) => {
        let dish = (await this.db.query("SELECT * FROM dish WHERE id = ?", [id]))[0];
        if (!dish) {
            return undefined;
        }
        dish.categories = await this.db.query(
            "SELECT cc.id AS category_id, cc.name, cs.id AS subcategory_id, cs.subname FROM dish_category dc " +
            "JOIN category_category cc ON dc.category_id = cc.id " +
            "JOIN category_subcategory cs ON dc.subcategory_id = cs.id " +
            "WHERE dc.dish_id = ? ORDER BY dc.id", [id]);
        dish.ingredients = await this.db.query(
            "SELECT i.name, di.count, cu.id AS unit_id, cu.name AS unit_name, cu.short_name FROM dish_ingredients di " +
            "JOIN ingredient i ON di.ingredient_id = i.id " +
            "JOIN category_unit cu ON di.count_unit = cu.id " +
            "WHERE di.dish_id = ? ORDER BY di.id", [id]);
        return dish;
    };

    getUnits = () => {
        return this.db.query("SELECT id, name, short_name FROM category_unit ORDER BY id");
    };

    /**
     * @param dish validated input, see lib/dishInput.js
     * @returns {Promise<number>} id of the new dish
     */
    createDish = (dish, imageName, username) => {
        return this.db.transaction(async (query) => {
            let record = {...this.toRecord(dish, username), image_name: imageName};
            let id = (await query("INSERT INTO dish SET ?", [record])).insertId;
            await this.insertRelations(query, id, dish);
            return id;
        });
    };

    /**
     * @param imageName undefined keeps the current image
     */
    updateDish = (id, dish, imageName, username) => {
        return this.db.transaction(async (query) => {
            let record = this.toRecord(dish, username);
            if (imageName) {
                record.image_name = imageName;
            }
            await query("UPDATE dish SET ? WHERE id = ?", [record, id]);
            await this.deleteRelations(query, id);
            await this.insertRelations(query, id, dish);
        });
    };

    deleteDish = (id) => {
        return this.db.transaction(async (query) => {
            await this.deleteRelations(query, id);
            await query("DELETE FROM dish WHERE id = ?", [id]);
        });
    };

    setDishOwner = (id, username) => {
        return this.db.query("UPDATE dish SET creator = ? WHERE id = ?", [username, id]);
    };

    toRecord = (dish, username) => ({
        name: dish.name,
        duration: dish.duration,
        short_description: dish.shortDescription,
        preparation: dish.preparation,
        creation_date: Date.now(),
        creator: username
    });

    deleteRelations = async (query, id) => {
        await query("DELETE FROM dish_ingredients WHERE dish_id = ?", [id]);
        await query("DELETE FROM dish_category WHERE dish_id = ?", [id]);
    };

    insertRelations = async (query, id, dish) => {
        // the category is derived from the subcategory, unknown ids are ignored
        await query("INSERT INTO dish_category (category_id, subcategory_id, dish_id) " +
            "SELECT category, id, ? FROM category_subcategory WHERE id IN (?)", [id, dish.subCategories]);

        for (let ingredient of dish.ingredients) {
            // LAST_INSERT_ID(id) returns the id of an already existing ingredient
            let ingredientId = (await query("INSERT INTO ingredient (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
                [ingredient.name])).insertId;
            await query("INSERT INTO dish_ingredients SET ?", [{
                count: ingredient.count,
                dish_id: id,
                ingredient_id: ingredientId,
                count_unit: ingredient.unit
            }]);
        }
    };
}

module.exports = DishHandler;
