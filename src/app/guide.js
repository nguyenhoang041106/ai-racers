// The guide that lies over the track while it is open.
import { $ } from './page.js';

export function createGuide() {
  const guide = $('guide'), opener = $('show-guide');
  function turn(open) {
    guide.hidden = !open;
    opener.setAttribute('aria-expanded', open);
    if (open) guide.scrollTop = 0;
    (open ? guide : opener).focus();
  }
  opener.addEventListener('click', () => turn(guide.hidden));
  $('close-guide').addEventListener('click', () => turn(false));
  // While it is open, no key means anything to the page behind it.
  window.addEventListener('keydown', (e) => {
    if (guide.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') turn(false);
  }, true);
  return { get open() { return !guide.hidden; } };
}
