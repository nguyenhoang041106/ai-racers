// Short ways to the elements of the page.
export const $ = (id) => document.getElementById(id);
export const write = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
