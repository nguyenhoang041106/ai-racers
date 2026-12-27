import { buildTrack } from '../sim/track.js';
import { checkTrack } from '../sim/check-track.js';
import { createRacer, stepRacer } from '../sim/race.js';
import { createKeyboard, inField } from '../drivers/keyboard.js';
import { createTraining, TRAINING } from '../learn/training.js';
import { firstTrack } from '../data/first-track.js';
import { createLibrary } from '../data/library.js';
import { fromFile, toFile } from '../data/design.js';
import { createChart } from './chart.js';
import { drawCar, drawPack, drawRays, drawTrack, fit, nearness } from './draw.js';
import { createEditorPanel } from './editor-panel.js';
import { download, fileName, readText } from './files.js';
import { $, write } from './page.js';

const STEP = 1 / 60;       // seconds of driving in one step of the simulation
const MOST_CATCH_UP = 0.1; // after a pause the cars drive on from where they were
const BUSY = 12;           // milliseconds of each picture for training at full speed
const MOST_STEPS = 3000;   // and this many steps at most
const SENSOR_NAMES = ['Left', 'Half left', 'Ahead', 'Half right', 'Right'];
const PACES = { 'pace-1': 1, 'pace-5': 5, 'pace-max': Infinity };

const canvas = $('view');
const { ground } = firstTrack; // the same for every track

function storage() {
  try { return window.localStorage; } catch { return null; } // the browser may forbid it
}
const library = createLibrary(storage());
let track = buildTrack(library.chosen());

// --- You drive ---------------------------------------------------------------

const keyboard = createKeyboard(window);
let mine = createRacer(track, keyboard);

function restart() { mine = createRacer(track, keyboard); }
$('restart').addEventListener('click', restart);
window.addEventListener('keydown', (e) => {
  if (learning || editing() || inField(e) || e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey) return;
  restart();
});

// --- Cars learn --------------------------------------------------------------

const newTraining = (brains) => createTraining(track, { brains, seed: Math.floor(Math.random() * 2 ** 32) });
let training = newTraining();
let running = true, pace = 1;

const metres = createChart($('chart-metres'), { tell: (v) => `${Math.floor(v)} m`, range: () => [0, TRAINING.laps * track.length] });
const times = createChart($('chart-time'), {
  tell: (v) => `${v.toFixed(1)} s`,
  range: (points) => [Math.min(...points.map((p) => p.value)), Math.max(...points.map((p) => p.value))],
});

function tellBest() {
  const { best } = training;
  if (!best) return 'No run is over yet';
  const run = best.finished
    ? `${TRAINING.laps} clean laps in ${best.time.toFixed(1)} s`
    : `${Math.floor(best.metres)} m, ${(best.metres / track.length).toFixed(1)} laps`;
  return `${run} (generation ${best.generation})`;
}

let charted = null; // the last generation in the charts
function showTraining() {
  const { history, generation, cars } = training;
  write('generation', String(generation));
  write('driving', `${training.driving()} of ${cars.length} cars still driving`);
  if (charted === history.at(-1)) return;
  charted = history.at(-1);
  write('best', tellBest());
  metres(history.map((h) => ({ generation: h.generation, value: h.metres })));
  times(history.filter((h) => h.finished).map((h) => ({ generation: h.generation, value: h.time })));
}

$('train').addEventListener('click', () => {
  running = !running;
  $('train').textContent = running ? 'Pause' : 'Train';
});
$('again').addEventListener('click', () => {
  if (training.history.length && !window.confirm('Start over with new cars? What these have learnt is lost.')) return;
  training = newTraining();
  trainings.set(library.chosen().id, { track, training });
  if (!running) $('train').click();
});
for (const id of Object.keys(PACES)) {
  $(id).addEventListener('click', () => {
    pace = PACES[id];
    for (const other of Object.keys(PACES)) $(other).setAttribute('aria-pressed', other === id);
  });
}

// --- Tracks ------------------------------------------------------------------

// What the cars learn on one track waits there while another one is chosen.
const trainings = new Map([[library.chosen().id, { track, training }]]);
const NOT_KEPT = 'This browser does not let the page keep your tracks. Save them to a file.';

function showTracks(note = '') {
  const chosen = library.chosen();
  $('track').replaceChildren(...library.list().map(({ id, name }) => new Option(name, id, false, id === chosen.id)));
  write('track-size', `${Math.round(track.length)} m a lap, ${track.width} m wide`);
  write('track-note', note || (library.lasting ? '' : NOT_KEPT));
}

/** Puts the chosen track on the ground, with its training. */
function useTrack() {
  const chosen = library.chosen();
  if (!trainings.has(chosen.id)) {
    track = buildTrack(chosen);
    trainings.set(chosen.id, { track, training: newTraining() });
  }
  ({ track, training } = trainings.get(chosen.id));
  owed = 0;
  restart();
  paint();
  showTracks();
}

function keepTrack(design, id) {
  const before = library.list().find((t) => t.id === id);
  const saved = library.save(design, id);
  library.choose(saved.id);
  const same = before && JSON.stringify([before.width, before.points]) === JSON.stringify([saved.width, saved.points]);
  const old = trainings.get(saved.id);
  if (old && !same) {
    // On a changed track the cars start again with what they have learnt.
    track = buildTrack(saved);
    trainings.set(saved.id, { track, training: newTraining(old.training.history.length ? old.training.cars.map((c) => c.brain) : undefined) });
  }
  useTrack();
}

let changing = null; // the id of the track in the editor, if it has one
const editor = createEditorPanel(canvas, ground, (e) => {
  const { left, top } = canvas.getBoundingClientRect(), sharp = window.devicePixelRatio || 1;
  return {
    x: ((e.clientX - left) * sharp - view.x) / view.scale,
    y: ((e.clientY - top) * sharp - view.y) / view.scale,
    pixel: sharp / view.scale,
  };
}, {
  save: (design) => { keepTrack(design, changing); showPanels(); },
  cancel: () => { owed = 0; showPanels(); },
  remove: () => { library.remove(changing); trainings.delete(changing); useTrack(); showPanels(); },
});
const editing = () => editor.open;

function edit(name, design, own = null) {
  changing = own;
  editor.start({ name, design, own: own !== null });
  showPanels();
}
$('new-track').addEventListener('click', () => edit(library.freeName()));
$('edit-track').addEventListener('click', () => {
  const { id, own, name, width, points } = library.chosen();
  if (own) edit(name, { width, points }, id);
  else edit(library.freeName(), { width, points });
});
$('track').addEventListener('change', () => {
  library.choose($('track').value);
  useTrack();
  if (!learning) $('track').blur(); // the arrow keys are for driving now
});
$('save-file').addEventListener('click', () => {
  const chosen = library.chosen();
  download(fileName(chosen.name, '.json'), toFile(chosen));
});
$('open-file').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  if (!file) return;
  try {
    const design = fromFile(await readText(file));
    if (checkTrack(design, ground).problems.length) edit(design.name, design);
    else keepTrack(design);
  } catch (e) {
    showTracks(e.message);
  }
  $('file').value = ''; // the same file may be opened again
});

// --- The page ----------------------------------------------------------------

let learning = true;
function choose(learn) {
  learning = learn;
  owed = 0;
  $('mode-learn').setAttribute('aria-pressed', learn);
  $('mode-drive').setAttribute('aria-pressed', !learn);
  showPanels();
}
function showPanels() {
  $('editor').hidden = !editing();
  for (const id of ['tracks', 'modes', 'sees']) $(id).hidden = editing();
  $('learn').hidden = editing() || !learning;
  $('drive').hidden = editing() || learning;
}
$('mode-learn').addEventListener('click', () => choose(true));
$('mode-drive').addEventListener('click', () => choose(false));

const gauges = SENSOR_NAMES.map((name) => {
  const row = document.createElement('li');
  row.innerHTML = `<span>${name}</span><span class="distance"></span><span class="bar"><i></i></span>`;
  $('sensors').append(row);
  return { distance: row.querySelector('.distance'), bar: row.querySelector('i') };
});

// The track is painted once for each size of the window.
const backdrop = document.createElement('canvas');
let view = null;
function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const sharp = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(width * sharp)), h = Math.max(1, Math.round(height * sharp));
  if (view && canvas.width === w && canvas.height === h) return;
  canvas.width = backdrop.width = w;
  canvas.height = backdrop.height = h;
  view = fit(ground, w, h);
  paint();
}
function paint() {
  const ctx = backdrop.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, backdrop.width, backdrop.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  drawTrack(ctx, track);
}

function show() {
  resize();
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (editing()) {
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    editor.show(ctx, (window.devicePixelRatio || 1) / view.scale);
    $('message').hidden = true;
    return;
  }
  if (learning) showTraining();
  const leader = learning ? training.leader() : null; // the blue car
  const racer = leader?.racer ?? mine;
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  if (learning && !$('only-best').checked) drawPack(ctx, training.cars.filter((c) => c !== leader));
  drawRays(ctx, racer);
  drawCar(ctx, racer.car);

  write('speed', String(Math.round(Math.abs(mine.car.speed) * 3.6)));
  racer.readings.forEach((r, i) => {
    const share = r.distance / racer.sensors.range;
    gauges[i].distance.textContent = r.hit ? `${r.distance.toFixed(1)} m` : `${r.distance} m or more`;
    gauges[i].bar.style.transform = `scaleX(${share})`;
    gauges[i].bar.style.background = nearness(share);
  });
  const message = !learning && mine.car.crashed ? 'You hit the wall. Press R to go back to the start.' : '';
  write('message', message);
  $('message').hidden = !message;
}

showTracks();
let last = performance.now(), owed = 0;
function frame() {
  const now = performance.now();
  const passed = Math.min((now - last) / 1000, MOST_CATCH_UP);
  last = now;
  if (editing()) {
    // Everything waits.
  } else if (!learning) {
    for (owed += passed; owed >= STEP - 1e-9; owed -= STEP) stepRacer(mine, track, STEP);
  } else if (running && pace === Infinity) {
    for (let i = 0; i < MOST_STEPS && performance.now() - now < BUSY; i++) training.step(STEP);
  } else if (running) {
    for (owed += passed * pace; owed >= STEP - 1e-9; owed -= STEP) training.step(STEP);
  }
  show();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
