/** Form for new and existing recipes */
import '/vendor/trix/trix.esm.min.js';

const form = document.getElementById('dish-form');
const rows = document.getElementById('ingredient-rows');
const template = document.getElementById('ingredient-template');
const error = document.getElementById('form-error');

function addRow() {
    rows.append(template.content.cloneNode(true));
    return rows.lastElementChild;
}

function showError(message) {
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView({ block: 'center' });
}

if (!rows.children.length) {
    addRow();
}

document.getElementById('add-ingredient').addEventListener('click', () => addRow().querySelector('input').focus());
rows.addEventListener('click', (event) => event.target.closest('[data-remove]')?.closest('.ingredient-row').remove());

// images belong into the image field, not into the text
form.addEventListener('trix-file-accept', (event) => event.preventDefault());

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    const data = new FormData(form);
    data.set('ingredients', JSON.stringify([...rows.children].map((row) => Object.fromEntries(
        [...row.querySelectorAll('[data-field]')].map((field) => [field.dataset.field, field.value])))));

    error.hidden = true;
    button.disabled = true;
    try {
        const response = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        const result = await response.json();
        if (response.ok) {
            location.replace(result.url);
            return;
        }
        showError(result.error);
    } catch (e) {
        showError('Das Rezept konnte nicht gespeichert werden. Prüfe deine Verbindung und versuche es noch einmal.');
    }
    button.disabled = false;
});
