// The human driver: turns held arrow keys into controls.
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Whether the key was pressed in a field or a list, which has its own use for it. */
export const inField = (e) => Boolean(e.target?.matches?.('input:not([type=checkbox]), select'));

/** @param driving whether the arrow keys are for the car now; otherwise they are left to the browser */
export function createKeyboard(target, driving = () => true) {
  const held = new Set();
  target.addEventListener('keydown', (e) => {
    if (!KEYS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || inField(e) || !driving()) return;
    held.add(e.key);
    e.preventDefault();
  });
  target.addEventListener('keyup', (e) => held.delete(e.key));
  // A key let go while another window is in front is never reported here.
  target.addEventListener('blur', () => held.clear());
  return () => ({
    throttle: held.has('ArrowUp') - held.has('ArrowDown'),
    steer: held.has('ArrowRight') - held.has('ArrowLeft'),
  });
}
