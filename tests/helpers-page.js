import { JSDOM, VirtualConsole } from 'jsdom';
import { createCanvas } from '@napi-rs/canvas';
import { buildPage } from '../tools/build.mjs';

/**
 * Opens the built page in jsdom, with a canvas that really draws and a clock
 * the test moves. jsdom runs the page but does not lay it out. The dice always
 * fall the same way, so the cars learn the same way in every test.
 */
export function openPage({ width = 1000, height = 700, drive = false } = {}) {
  const errors = [];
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
  return {
    window, $, errors, tick,
    run: (seconds, fps = 60) => { for (let i = 0; i < Math.round(seconds * fps); i++) tick(1000 / fps); },
    down: send('keydown'), up: send('keyup'),
    speed: () => Number($('speed').textContent),
    distances: () => [...window.document.querySelectorAll('#sensors .distance')].map((e) => parseFloat(e.textContent)),
    message: () => ($('message').hidden ? '' : $('message').textContent.trim()),
    picture: () => surfaces.get($('view')),
  };
}
