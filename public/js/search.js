/** Updates the results while typing. Without this script the form just loads the page. */
const input = document.getElementById('search');
let timer;
let request = 0;

async function search() {
    const current = ++request;
    const url = '/browse' + (input.value.trim() ? '?search=' + encodeURIComponent(input.value.trim()) : '');
    try {
        const response = await fetch(url);
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        const results = page.getElementById('results');
        // ignore outdated answers
        if (current === request && results) {
            document.getElementById('results').replaceChildren(...results.childNodes);
            history.replaceState(null, '', url);
        }
    } catch (e) {
        // offline: the form can still be submitted
    }
}

input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(search, 250);
});
