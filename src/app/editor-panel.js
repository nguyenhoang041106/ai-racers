// The part of the page where a track is drawn and changed.
import { createEditor } from '../editor/editor.js';
import { LIMITS } from '../sim/check-track.js';
import { inField } from '../drivers/keyboard.js';
import { drawEditor } from './draw.js';
import { $, write } from './page.js';

const REACH = { mouse: 12, pen: 14, touch: 24 }; // pixels around a point that count as on it
const HINTS = {
  draw: 'Hold the mouse button down and draw one loop on the ground. The cars start where you start and drive the way you draw.',
  change: 'Drag a point to move it. Click the track between two points to add one.',
};
const TOO_SHORT = 'That was too short. Draw one whole loop without letting go.';

/**
 * @param place turns a pointer event into metres on the ground, with `pixel`, the size of a pixel there
 * @param on.save gets { name, width, points }, on.cancel and on.remove get nothing; each closes the editor
 */
export function createEditorPanel(canvas, ground, place, on) {
  let editor = null, pointer = null;

  Object.assign($('width'), { min: LIMITS.narrowest, max: LIMITS.widest });

  function close(then, value) {
    editor = pointer = null;
    canvas.classList.remove('drawing');
    then(value);
  }
  const buttons = {
    undo: () => editor.undo(),
    clear: () => editor.clear(),
    'remove-point': () => editor.remove(),
    'start-here': () => editor.startHere(),
    reverse: () => editor.reverse(),
    save: () => close(on.save, { name: $('name').value, ...editor.design() }),
    cancel: () => {
      if (editor.canUndo && !window.confirm('Leave without saving? Your changes to the track are lost.')) return;
      close(on.cancel);
    },
    'delete-track': () => {
      if (window.confirm(`Delete "${$('delete-track').dataset.name}"? This cannot be undone.`)) close(on.remove);
    },
  };
  for (const [id, act] of Object.entries(buttons)) $(id).addEventListener('click', act);
  $('width').addEventListener('input', () => editor.setWidth(Number($('width').value)));

  canvas.addEventListener('pointerdown', (e) => {
    if (!editor || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    document.activeElement?.blur?.(); // so that Delete means the point, not a letter of the name
    pointer = e.pointerId;
    canvas.setPointerCapture?.(pointer);
    const { x, y, pixel } = place(e);
    editor.press(x, y, (REACH[e.pointerType] ?? REACH.mouse) * pixel);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!editor || e.pointerId !== pointer) return;
    const { x, y } = place(e);
    editor.move(x, y);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (e) => {
      if (!editor || e.pointerId !== pointer) return;
      pointer = null;
      editor.release();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (!editor || inField(e)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') editor.remove();
    else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) editor.undo();
    else return;
    e.preventDefault();
  });

  return {
    get open() { return editor !== null; },
    /** @param design the track to change, none to draw a new one; `own` when it can be deleted */
    start({ name, design, own = false }) {
      editor = createEditor(ground, design);
      $('name').value = name;
      $('delete-track').hidden = !own;
      $('delete-track').dataset.name = name;
      canvas.classList.add('drawing');
    },
    show(ctx, pixel) {
      drawEditor(ctx, editor, ground, pixel);
      write('hint', editor.empty ? HINTS.draw : HINTS.change);
      write('problems', editor.missed ? TOO_SHORT : editor.problems.map((p) => p.text).join('\n'));
      write('width-value', `${editor.width} m`);
      if (Number($('width').value) !== editor.width) $('width').value = editor.width;
      $('save').disabled = !editor.ready;
      $('undo').disabled = !editor.canUndo;
      $('clear').disabled = $('reverse').disabled = editor.empty;
      $('remove-point').disabled = !editor.canRemove;
      $('start-here').disabled = !editor.selected;
    },
  };
}
