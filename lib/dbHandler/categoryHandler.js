"use strict";

// the number of dishes, each one is counted once even if it is in several subcategories
const CATEGORIES = "SELECT cc.id, cc.name, cc.image_name, " +
    "(SELECT COUNT(DISTINCT dish_id) FROM dish_category WHERE category_id = cc.id) AS dishes, " +
    "(SELECT COUNT(*) FROM category_subcategory WHERE category = cc.id) AS subCategories " +
    "FROM category_category cc";

const SUB_CATEGORIES = "SELECT cs.id, cs.subname AS name, cs.image_name, cs.category AS category_id, cc.name AS category, " +
    "(SELECT COUNT(DISTINCT dish_id) FROM dish_category WHERE subcategory_id = cs.id) AS dishes " +
    "FROM category_subcategory cs JOIN category_category cc ON cs.category = cc.id";

class CategoryHandler {

    constructor(db) {
        this.db = db;
    }

    getCategories = () => this.db.query(CATEGORIES + " ORDER BY cc.name");

    getCategory = async (id) => (await this.db.query(CATEGORIES + " WHERE cc.id = ?", [id]))[0];

    getSubCategories = (categoryId) => this.db.query(SUB_CATEGORIES + " WHERE cs.category = ? ORDER BY cs.subname", [categoryId]);

    getSubCategory = async (id) => (await this.db.query(SUB_CATEGORIES + " WHERE cs.id = ?", [id]))[0];

    /**
     * @returns all categories, each with an array of its subcategories
     */
    getCategoryTree = async () => {
        let categories = await this.db.query("SELECT id, name FROM category_category ORDER BY name");
        let subCategories = await this.db.query("SELECT id, subname AS name, category FROM category_subcategory ORDER BY subname");
        return categories.map((category) => ({
            ...category,
            subCategories: subCategories.filter((subCategory) => subCategory.category === category.id)
        }));
    };

    isCategoryNameTaken = async (name, ownId = 0) => {
        return (await this.db.query("SELECT id FROM category_category WHERE name = ? AND id <> ?", [name, ownId])).length > 0;
    };

    isSubCategoryNameTaken = async (categoryId, name, ownId = 0) => {
        return (await this.db.query("SELECT id FROM category_subcategory WHERE category = ? AND subname = ? AND id <> ?",
            [categoryId, name, ownId])).length > 0;
    };

    createCategory = async (name, imageName) => {
        return (await this.db.query("INSERT INTO category_category SET ?", [{name: name, image_name: imageName}])).insertId;
    };

    createSubCategory = async (categoryId, name, imageName) => {
        return (await this.db.query("INSERT INTO category_subcategory SET ?",
            [{category: categoryId, subname: name, image_name: imageName}])).insertId;
    };

    /**
     * @param imageName undefined keeps the current image
     */
    updateCategory = (id, name, imageName) => {
        return this.db.query("UPDATE category_category SET ? WHERE id = ?",
            [imageName ? {name: name, image_name: imageName} : {name: name}, id]);
    };

    updateSubCategory = (id, name, imageName) => {
        return this.db.query("UPDATE category_subcategory SET ? WHERE id = ?",
            [imageName ? {subname: name, image_name: imageName} : {subname: name}, id]);
    };

    /**
     * @returns {Promise<boolean>} false if the category still has subcategories or dishes
     */
    deleteCategory = (id) => this.deleteUnused("DELETE FROM category_category WHERE id = ?", id);

    deleteSubCategory = (id) => this.deleteUnused("DELETE FROM category_subcategory WHERE id = ?", id);

    deleteUnused = async (sql, id) => {
        try {
            await this.db.query(sql, [id]);
            return true;
        } catch (e) {
            // the foreign keys protect categories in use
            if (e.code === 'ER_ROW_IS_REFERENCED_2') {
                return false;
            }
            throw e;
        }
    };
}

module.exports = CategoryHandler;
