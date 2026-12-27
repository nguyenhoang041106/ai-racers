import { buildTrack } from '../sim/track.js';
import { checkTrack } from '../sim/check-track.js';
import { createRacer, stepRacer } from '../sim/race.js';
import { createContest } from '../sim/contest.js';
import { createKeyboard, inField } from '../drivers/keyboard.js';
import { createTraining, TRAINING } from '../learn/training.js';
import { brainDriver } from '../learn/brain.js';
import { SETTINGS, sensorsOf, USUAL } from '../learn/setup.js';
import { firstTrack } from '../data/first-track.js';
import { createLibrary } from '../data/library.js';
import { toFile } from '../data/design.js';
import { carsToFile, openFile } from '../data/cars.js';
import { createGarage, sameShape } from '../data/garage.js';
import { createChart } from './chart.js';
import { drawCar, drawPack, drawRays, drawRival, drawTrack, fit } from './draw.js';
import { createEditorPanel } from './editor-panel.js';
import { download, fileName, readText } from './files.js';
import { createGuide } from './guide.js';
import { $, write } from './page.js';
import { createRacePanel, raceMessage } from './race-panel.js';
import { createSensorPanel } from './sensor-panel.js';
import { createSettingsPanel } from './settings-panel.js';

const STEP = 1 / 60;       // seconds of driving in one step of the simulation
const MOST_CATCH_UP = 0.1; // after a pause the cars drive on from where they were
const BUSY = 12;           // milliseconds of each picture for training at full speed
const MOST_STEPS = 3000;   // and this many steps at most
const KEEP_EVERY = 3000;   // milliseconds between two looks whether there are new cars to keep
const PACES = { 'pace-1': 1, 'pace-5': 5, 'pace-max': Infinity };

const canvas = $('view');
const { ground } = firstTrack; // the same for every track

function storage() {
  try { return window.localStorage; } catch { return null; } // the browser may forbid it
}
const library = createLibrary(storage()), garage = createGarage(storage());
let mode = 'learn'; // or 'drive' or 'race'
const guide = createGuide();

// --- Cars learn --------------------------------------------------------------

// What the cars learn on one track waits there while another one is chosen.
// `kept` is the generation that lies in the garage.
const trainings = new Map();
let setup = USUAL; // on the sliders; what needs new brains may still wait for them
const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Sets cars to work on a track: new ones, or those that `start` gives: { from }, or { brains, setup }. */
function train(design, start = {}) {
  const track = buildTrack(design);
  const entry = { design, track, training: createTraining(track, { setup, ...start, seed: randomSeed() }), kept: 0 };
  trainings.set(design.id, entry);
  return entry;
}
/** The training on a track: the one that waits, or the one in the garage, or a new one. */
function trainingFor(design) {
  if (trainings.has(design.id)) return trainings.get(design.id);
  const from = garage.load(design), entry = train(design, { from: from ?? undefined });
  if (from) entry.kept = from.generation;
  return entry;
}
function keepCars() {
  const lasting = library.lasting && garage.lasting;
  library.retry();
  for (const entry of trainings.values()) {
    if (entry.kept === entry.training.generation) continue;
    garage.keep(entry.design, entry.training);
    if (garage.lasting) entry.kept = entry.training.generation;
  }
  if (lasting !== (library.lasting && garage.lasting)) showTracks();
}
window.addEventListener('pagehide', keepCars);

let { track, training } = trainingFor(library.chosen());
let running = true, pace = 1;

// --- You drive, alone or in a race --------------------------------------------

const keyboard = createKeyboard(window, () => mode !== 'learn' && !editing());
let mine = null; // your car
let contest = null; // the race, if there is one
const showRace = createRacePanel();

function restart() {
  const sensors = sensorsOf(training.setup);
  contest = mode === 'race' && training.best ? createContest(track, keyboard, brainDriver(training.best.brain, sensors.range), { sensors }) : null;
  mine = contest ? contest.you.racer : createRacer(track, keyboard, sensors);
}
restart();
$('restart').addEventListener('click', restart);
window.addEventListener('keydown', (e) => {
  if (mode === 'learn' || editing() || inField(e) || e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey) return;
  restart();
});

// --- How the cars get on -------------------------------------------------------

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
  $('save-cars').disabled = !training.best;
  metres(history.map((h) => ({ generation: h.generation, value: h.metres })));
  times(history.filter((h) => h.finished).map((h) => ({ generation: h.generation, value: h.time })));
}

$('train').addEventListener('click', () => {
  running = !running;
  $('train').textContent = running ? 'Pause' : 'Train';
});
function startOver() {
  if (training.history.length && !window.confirm('Start over with new cars? What these have learnt is lost.')) return;
  ({ track, training } = train(library.chosen()));
  restart();
  showSettings(setup, training.setup);
  if (!running) $('train').click();
}
$('again').addEventListener('click', startOver);
for (const id of Object.keys(PACES)) {
  $(id).addEventListener('click', () => {
    pace = PACES[id];
    for (const other of Object.keys(PACES)) $(other).setAttribute('aria-pressed', other === id);
  });
}

// --- Settings ----------------------------------------------------------------

const showSettings = createSettingsPanel({
  tune(part) {
    setup = { ...setup, ...part };
    // What the brains are built for waits for new cars.
    training.tune(Object.fromEntries(Object.entries(part).filter(([key]) => !SETTINGS[key].built)));
    trainings.get(library.chosen().id).kept = 0; // so that it is kept, too
    showSettings(setup, training.setup);
  },
  startOver,
});
setup = training.setup;
showSettings(setup, training.setup);

// --- Tracks ------------------------------------------------------------------

const NOT_KEPT = 'This browser does not let the page keep your tracks and cars. Save them to a file.';

function showTracks(note = '', good = false) {
  const chosen = library.chosen();
  $('track').replaceChildren(...library.list().map(({ id, name }) => new Option(name, id, false, id === chosen.id)));
  write('track-size', `${Math.round(track.length)} m a lap, ${track.width} m wide`);
  $('track-note').classList.toggle('good', good);
  write('track-note', note || (library.lasting && garage.lasting ? '' : NOT_KEPT));
}

/** Puts the chosen track on the ground, with its training. */
function useTrack() {
  ({ track, training } = trainingFor(library.chosen()));
  setup = training.setup;
  showSettings(setup, training.setup);
  owed = 0;
  restart();
  paint();
  showTracks();
}

function keepTrack(design, id) {
  const before = library.list().find((t) => t.id === id);
  const saved = library.save(design, id);
  library.choose(saved.id);
  const old = trainings.get(saved.id);
  // On a changed track the cars start again with what they have learnt.
  if (old && !(before && sameShape(before, saved))) train(saved, { setup: old.training.setup, ...(old.training.best && { brains: old.training.cars.map((c) => c.brain) }) });
  useTrack();
}

/** Puts cars from a file on the track they know, which is added if it is not there yet. */
function openCars(design, cars) {
  if (checkTrack(design, ground).problems.length) throw new Error('The track in this file cannot be driven.');
  const there = library.list().find((t) => sameShape(t, design));
  if (there && trainingFor(there).training.best && !window.confirm(`Replace the cars that have learnt on "${there.name}"? What these have learnt is lost.`)) return;
  const home = there ?? library.save(design);
  library.choose(home.id);
  train(home, { from: cars });
  useTrack();
  showTracks(`The cars from the file are here, in generation ${cars.generation}.`, true);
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
  remove: () => { library.remove(changing); garage.remove(changing); trainings.delete(changing); useTrack(); showPanels(); },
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
  if (mode !== 'learn') $('track').blur(); // the arrow keys are for driving now
});
$('save-file').addEventListener('click', () => {
  const chosen = library.chosen();
  download(fileName(chosen.name, '.json'), toFile(chosen));
});
$('save-cars').addEventListener('click', () => {
  const chosen = library.chosen();
  download(fileName(`${chosen.name}, cars of generation ${training.generation}`, '.json'), carsToFile(chosen, training));
});
$('open-file').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  if (!file) return;
  try {
    const { design, cars } = openFile(await readText(file));
    if (cars) openCars(design, cars);
    else if (checkTrack(design, ground).problems.length) edit(design.name, design);
    else keepTrack(design);
  } catch (e) {
    showTracks(e.message);
  }
  $('file').value = ''; // the same file may be opened again
});

// --- The page ----------------------------------------------------------------

const MODES = ['learn', 'drive', 'race'];
function choose(next) {
  const racing = mode === 'race' || next === 'race';
  mode = next;
  owed = 0;
  if (racing) restart();
  for (const m of MODES) $(`mode-${m}`).setAttribute('aria-pressed', m === mode);
  showPanels();
}
function showPanels() {
  $('editor').hidden = !editing();
  for (const id of ['tracks', 'modes']) $(id).hidden = editing();
  $('learn').hidden = editing() || mode !== 'learn';
  $('drive').hidden = editing() || mode === 'learn';
  $('race').hidden = editing() || mode !== 'race';
  $('sees').hidden = editing() || mode === 'race';
}
for (const m of MODES) $(`mode-${m}`).addEventListener('click', () => choose(m));

const showSensors = createSensorPanel();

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
  const learning = mode === 'learn', racing = mode === 'race';
  if (learning) showTraining();
  const leader = learning ? training.leader() : null; // the blue car
  const racer = leader?.racer ?? mine;
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  if (learning && !$('only-best').checked) drawPack(ctx, training.cars.filter((c) => c !== leader));
  if (!racing) drawRays(ctx, racer);
  if (contest) drawRival(ctx, contest.best.racer.car);
  drawCar(ctx, racer.car);

  write('speed', String(Math.round(Math.abs(mine.car.speed) * 3.6)));
  showSensors(racer);
  let message = '';
  if (racing) {
    showRace(contest);
    write('race-best', tellBest());
    message = raceMessage(contest);
  } else if (!learning && mine.car.crashed) message = 'You hit the wall. Press R to go back to the start.';
  write('message', message);
  $('message').hidden = !message;
}

showTracks();
let last = performance.now(), owed = 0, looked = last;
function frame() {
  const now = performance.now();
  const passed = Math.min((now - last) / 1000, MOST_CATCH_UP);
  last = now;
  if (editing() || (guide.open && mode !== 'learn')) {
    // Everything waits.
  } else if (mode === 'race') {
    for (owed += passed; owed >= STEP - 1e-9; owed -= STEP) contest?.step(STEP);
  } else if (mode === 'drive') {
    for (owed += passed; owed >= STEP - 1e-9; owed -= STEP) stepRacer(mine, track, STEP);
  } else if (running && pace === Infinity) {
    for (let i = 0; i < MOST_STEPS && performance.now() - now < BUSY; i++) training.step(STEP);
  } else if (running) {
    for (owed += passed * pace; owed >= STEP - 1e-9; owed -= STEP) training.step(STEP);
  }
  if (now - looked >= KEEP_EVERY) {
    looked = now;
    keepCars();
  }
  show();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
