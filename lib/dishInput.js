"use strict";

const { UserError } = require('./errors');
const { cleanHtml, isEmptyHtml } = require('./recipeHtml');
const { parseId, requiredText } = require('./validation');

const parseIngredients = (json) => {
    let ingredients;
    try {
        ingredients = JSON.parse(json);
    } catch (e) {
        ingredients = null;
    }
    if (!Array.isArray(ingredients) || ingredients.length > 200) {
        throw new UserError(400, 'Die Zutaten sind ungültig.');
    }
    return ingredients.map((ingredient) => {
        let name = requiredText(ingredient?.name, 'Bitte gib für jede Zutat einen Namen ein.');
        // amounts are numbers, ranges or fractions like 1/2
        let count = String(ingredient.count ?? '').replace(/[^0-9.,\/-]/g, '').slice(0, 255);
        let unit = parseId(ingredient.unit);
        if (!count) {
            throw new UserError(400, 'Bitte gib für „' + name + '“ eine Menge als Zahl ein.');
        }
        if (!unit) {
            throw new UserError(400, 'Bitte wähle für „' + name + '“ eine Einheit.');
        }
        return {name: name, count: count, unit: unit};
    });
};

/**
 * Validates the recipe form
 * @throws UserError if the input is incomplete
 */
module.exports = (body) => {
    let name = requiredText(body.name, 'Bitte gib einen Namen ein.');
    let shortDescription = typeof body.shortDescription === 'string' ? body.shortDescription.trim().slice(0, 255) : '';
    let duration = parseId(body.duration);
    if (!duration || duration > 100000) {
        throw new UserError(400, 'Bitte gib die Dauer in ganzen Minuten ein.');
    }

    // a single checkbox is sent as string, several as array
    let subCategories = [body.subCategories].flat().map(parseId).filter(Boolean);
    if (!subCategories.length) {
        throw new UserError(400, 'Bitte wähle mindestens eine Kategorie.');
    }

    let ingredients = parseIngredients(body.ingredients);
    if (!ingredients.length) {
        throw new UserError(400, 'Bitte füge mindestens eine Zutat hinzu.');
    }

    let preparation = typeof body.preparation === 'string' ? cleanHtml(body.preparation) : '';
    if (isEmptyHtml(preparation)) {
        throw new UserError(400, 'Bitte beschreibe die Zubereitung.');
    }
    if (Buffer.byteLength(preparation) > 65535) {
        throw new UserError(400, 'Der Text der Zubereitung ist zu lang.');
    }

    return {
        name: name,
        shortDescription: shortDescription,
        duration: duration,
        subCategories: subCategories,
        ingredients: ingredients,
        preparation: preparation
    };
};
