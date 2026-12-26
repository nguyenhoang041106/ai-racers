import { buildTrack } from '../sim/track.js';
import { createRacer, stepRacer } from '../sim/race.js';
import { createKeyboard } from '../drivers/keyboard.js';
import { firstTrack } from '../data/first-track.js';
import { drawCar, drawRays, drawTrack, fit, nearness } from './draw.js';

const STEP = 1 / 60;       // seconds of driving in one step of the simulation
const MOST_CATCH_UP = 0.1; // after a pause the car drives on from where it was
const SENSOR_NAMES = ['Left', 'Half left', 'Ahead', 'Half right', 'Right'];

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const track = buildTrack(firstTrack);
const keyboard = createKeyboard(window);
let racer = createRacer(track, keyboard);

const gauges = SENSOR_NAMES.map((name) => {
  const row = document.createElement('li');
  row.innerHTML = `<span>${name}</span><span class="distance"></span><span class="bar"><i></i></span>`;
  $('sensors').append(row);
  return { distance: row.querySelector('.distance'), bar: row.querySelector('i') };
});

function restart() { racer = createRacer(track, keyboard); }
$('restart').addEventListener('click', restart);
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) restart();
});

// The track never changes, so it is painted once for each size of the window.
const backdrop = document.createElement('canvas');
let view = null;
function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const sharp = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(width * sharp)), h = Math.max(1, Math.round(height * sharp));
  if (view && canvas.width === w && canvas.height === h) return;
  canvas.width = backdrop.width = w;
  canvas.height = backdrop.height = h;
  view = fit(firstTrack.ground, w, h);
  const ctx = backdrop.getContext('2d');
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  drawTrack(ctx, track);
}

function show() {
  resize();
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  drawRays(ctx, racer);
  drawCar(ctx, racer.car);

  $('speed').textContent = Math.round(Math.abs(racer.car.speed) * 3.6);
  racer.readings.forEach((r, i) => {
    const share = r.distance / racer.sensors.range;
    gauges[i].distance.textContent = r.hit ? `${r.distance.toFixed(1)} m` : `${r.distance} m or more`;
    gauges[i].bar.style.transform = `scaleX(${share})`;
    gauges[i].bar.style.background = nearness(share);
  });
  const message = racer.car.crashed ? 'You hit the wall. Press R to go back to the start.' : '';
  if ($('message').textContent !== message) $('message').textContent = message;
  $('message').hidden = !message;
}

let last = performance.now(), owed = 0;
function frame() {
  const now = performance.now();
  owed = Math.min(owed + (now - last) / 1000, MOST_CATCH_UP);
  last = now;
  while (owed >= STEP - 1e-9) { stepRacer(racer, track, STEP); owed -= STEP; }
  show();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
