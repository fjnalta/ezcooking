/** Loaded on every page, everything here only improves pages which already work on their own. */

/** Shows a modal dialog. Texts are never interpreted as HTML. */
function confirmDialog(title, text, confirmLabel) {
    return new Promise((resolve) => {
        const dialog = document.createElement('dialog');
        const heading = document.createElement('h2');
        const message = document.createElement('p');
        const head = document.createElement('div');
        const body = document.createElement('div');
        const actions = document.createElement('div');
        const button = (label, className, value) => {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = className;
            el.textContent = label;
            el.addEventListener('click', () => dialog.close(value));
            return el;
        };

        heading.id = 'dialog-title';
        heading.textContent = title;
        message.textContent = text;
        head.className = 'dialog-head';
        body.className = 'dialog-body';
        actions.className = 'dialog-actions';
        dialog.setAttribute('aria-labelledby', heading.id);
        actions.append(button('Abbrechen', 'button', ''), button(confirmLabel, 'button danger', 'yes'));
        head.append(heading);
        body.append(message, actions);
        dialog.append(head, body);
        dialog.addEventListener('close', () => {
            dialog.remove();
            resolve(dialog.returnValue === 'yes');
        });
        document.body.append(dialog);
        dialog.showModal();
    });
}

// forms which delete something ask first
for (const form of document.querySelectorAll('form[data-confirm]')) {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const { confirm, confirmTitle, confirmLabel } = form.dataset;
        if (await confirmDialog(confirmTitle, confirm, confirmLabel)) {
            form.submit(); // does not trigger the submit event again
        }
    });
}

// installed on the home screen there is no back button of the browser
for (const link of document.querySelectorAll('a[data-back]')) {
    link.addEventListener('click', (event) => {
        if (document.referrer.startsWith(location.origin + '/') && !/\/(login|edit)$|\/dish$/.test(document.referrer)) {
            event.preventDefault();
            history.back();
        }
    });
}

// show the selected image before it is uploaded
for (const input of document.querySelectorAll('input[data-preview]')) {
    const preview = document.getElementById(input.dataset.preview);
    const original = preview.src;
    input.addEventListener('change', () => {
        preview.src = input.files[0] ? URL.createObjectURL(input.files[0]) : original;
    });
}

// iPads identify themselves as Mac, but only they have a touch screen
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isInstalled = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const installHint = document.getElementById('install-hint');
if (installHint && isIos && !isInstalled) {
    installHint.hidden = false;
}
