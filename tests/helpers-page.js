import { JSDOM, VirtualConsole } from 'jsdom';
import { createCanvas } from '@napi-rs/canvas';
import { buildPage } from '../tools/build.mjs';

/**
 * Opens the built page in jsdom, with a canvas that really draws and a clock
 * the test moves. jsdom runs the page but does not lay it out. The dice always
 * fall the same way, so the cars learn the same way in every test.
 */
export function openPage({ width = 1000, height = 700, drive = false, kept = new Map(), storage = 'works' } = {}) {
  const errors = [], downloads = [], asked = [];
  let answer = true;
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => errors.push(e));
  virtualConsole.on('error', (e) => errors.push(e));
  const surfaces = new WeakMap();
  let frame = null, now = 0;
  const { window } = new JSDOM(buildPage(), {
    runScripts: 'dangerously', url: 'file:///C:/Users/x/ai-racers.html', virtualConsole,
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = function () {
        let s = surfaces.get(this);
        if (!s || s.width !== this.width || s.height !== this.height) {
          s = createCanvas(this.width, this.height);
          surfaces.set(this, s);
          const ctx = s.getContext('2d'), draw = ctx.drawImage.bind(ctx);
          ctx.drawImage = (image, ...rest) => draw(surfaces.get(image) || image, ...rest);
        }
        return s.getContext('2d');
      };
      w.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width, height });
      w.requestAnimationFrame = (f) => { frame = f; return 1; };
      w.performance.now = () => now;
      // jsdom gives a file: page no storage; browsers do. `kept` is what stays when a page is closed.
      Object.defineProperty(w, 'localStorage', { get() {
        if (storage === 'forbidden') throw new w.DOMException('denied', 'SecurityError');
        return {
          getItem: (k) => kept.get(k) ?? null,
          setItem: (k, v) => { if (storage === 'full') throw new w.DOMException('full', 'QuotaExceededError'); kept.set(k, String(v)); },
        };
      } });
      w.confirm = (question) => { asked.push(question); return answer; };
      const blobs = new Map();
      w.URL.createObjectURL = (blob) => { blobs.set(`blob:${blobs.size}`, blob); return `blob:${blobs.size - 1}`; };
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = function () { downloads.push({ name: this.download, blob: blobs.get(this.href) }); };
      w.Element.prototype.setPointerCapture = () => {}; // jsdom knows no pointer but the mouse
      let dice = 0;
      w.Math.random = () => (dice = (dice + 0.37) % 1);
    },
  });
  const $ = (id) => window.document.getElementById(id);
  const tick = (ms) => { now += ms; const f = frame; frame = null; f(now); };
  tick(0);
  if (drive) { $('mode-drive').click(); tick(16); }
  const send = (type) => (key, more = {}) =>
    window.dispatchEvent(new window.KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...more }));
  // The place of a spot on the ground, in the pixels of the window.
  const scale = Math.min(width / 200, height / 125);
  const spot = ({ x, y }) => ({ clientX: x * scale + (width - 200 * scale) / 2, clientY: y * scale + (height - 125 * scale) / 2 });
  const pointer = (type, p, more = {}) => $('view').dispatchEvent(new window.PointerEvent(type, {
    ...spot(p), button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', bubbles: true, cancelable: true, ...more,
  }));
  return {
    window, $, errors, tick, downloads, asked, kept, pointer,
    refuse: () => { answer = false; },
    /** Presses at the first place, moves through the others and lets go. */
    drag: ([first, ...others], more) => {
      pointer('pointerdown', first, more);
      for (const p of others) pointer('pointermove', p, more);
      pointer('pointerup', others.at(-1) ?? first, more);
      tick(16);
    },
    text: (id) => $(id).textContent.trim(),
    shown: (id) => { for (let e = $(id); e; e = e.parentElement) if (e.hidden) return false; return true; },
    set: (id, value, type = 'change') => {
      $(id).value = value;
      for (const t of new Set(['input', type])) $(id).dispatchEvent(new window.Event(t, { bubbles: true }));
      tick(16);
    },
    run: (seconds, fps = 60) => { for (let i = 0; i < Math.round(seconds * fps); i++) tick(1000 / fps); },
    down: send('keydown'), up: send('keyup'),
    speed: () => Number($('speed').textContent),
    distances: () => [...window.document.querySelectorAll('#sensors .distance')].map((e) => parseFloat(e.textContent)),
    message: () => ($('message').hidden ? '' : $('message').textContent.trim()),
    picture: () => surfaces.get($('view')),
  };
}
