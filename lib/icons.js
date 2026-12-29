"use strict";

// Same symbols as in ezChecklist, all on a 24x24 grid
const ICONS = {
    plus: 'M12 5v14M5 12h14',
    back: 'M15 5l-7 7 7 7',
    forward: 'M9 5l7 7-7 7',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5',
    leave: 'M14 4.5H5v15h9M10 12h10M16.5 8.5L20 12l-3.5 3.5',
    close: 'M6 6l12 12M18 6L6 18',
    shield: 'M12 3.5l7.5 2.7v5.3c0 4.6-3.1 7.7-7.5 9-4.4-1.3-7.5-4.4-7.5-9V6.2zM8.5 12l2.5 2.5 4.5-5',
    search: 'M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L20 20',
    user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20.5a7.5 7.5 0 0115 0',
    clock: 'M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 7.5V12l3 2',
    calendar: 'M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V8M15.5 3.5V8',
    pot: 'M5 10h14v7a3 3 0 01-3 3H8a3 3 0 01-3-3zM2.5 12.5H5M19 12.5h2.5M9 6.5c-1-1 1-2 0-3M12.5 6.5c-1-1 1-2 0-3M16 6.5c-1-1 1-2 0-3',
    grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
    book: 'M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14c-3.5 0-6.5.5-8.5 2zM12 6.5v14',
    bold: 'M7.5 5h5a3.5 3.5 0 010 7h-5zM7.5 12h6a3.5 3.5 0 010 7h-6z',
    italic: 'M10 5h7M7 19h7M14 5l-4 14',
    heading: 'M6 5v14M18 5v14M6 12h12',
    bullets: 'M9.5 6H20M9.5 12H20M9.5 18H20M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    numbers: 'M10.5 6H20M10.5 12H20M10.5 18H20M4 4.5l1.5-1V9M3.5 15.5c0-2 3-2 3 0 0 1.5-3 3-3 4.500h3',
    undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3',
    redo: 'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 000 11h3'
};

/**
 * @returns {string} html of a decorative icon
 */
module.exports = (name) => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
