import test from 'node:test';
import assert from 'node:assert/strict';
import { carsToFile, openFile, packCars, readCars } from '../src/data/cars.js';
import { createGarage } from '../src/data/garage.js';
import { toFile } from '../src/data/design.js';
import { firstTrack } from '../src/data/first-track.js';
import { buildTrack } from '../src/sim/track.js';
import { SETTINGS, USUAL } from '../src/learn/setup.js';
import { createTraining } from '../src/learn/training.js';

const DT = 1 / 60;
const track = buildTrack(firstTrack);
const finish = (t) => { const { generation } = t; while (t.generation === generation) t.step(DT); return t.history.at(-1); };
const trained = createTraining(track, { setup: { ...USUAL, count: 20 }, seed: 3 });
for (let i = 0; i < 4; i++) finish(trained);
const again = (value) => JSON.parse(JSON.stringify(value));
const packed = () => again(packCars(trained));

function shelf(kept = new Map()) {
  return {
    kept, full: false, writes: 0,
    getItem: (k) => kept.get(k) ?? null,
    setItem(k, v) { if (this.full) throw new Error('full'); this.writes++; kept.set(k, String(v)); },
    removeItem: (k) => kept.delete(k),
  };
}
const here = { id: 'first', ...firstTrack };

test('a training that was packed goes on where it was', () => {
  const back = createTraining(track, { from: readCars(packed()) });
  assert.equal(back.generation, 5);
  assert.deepEqual(back.cars.map((c) => c.brain), trained.cars.map((c) => c.brain));
  assert.deepEqual(back.best, trained.best);
  assert.deepEqual(back.history.map((h) => [h.generation, h.finished]), trained.history.map((h) => [h.generation, h.finished]));
  back.history.forEach((h, i) => assert.ok(Math.abs(h.metres - trained.history[i].metres) < 0.01 && Math.abs(h.time - trained.history[i].time) < 0.01));
  assert.equal(back.cars[0].champion, true);
  assert.equal(back.driving(), 20);
});

test('the best car drives exactly the same run after packing', () => {
  const back = createTraining(track, { from: readCars(packed()) });
  const champion = back.cars[0];
  finish(back);
  assert.equal(champion.metres, trained.history.at(-1).metres);
  assert.equal(champion.time, trained.history.at(-1).time);
});

test('a restored training counts on and never falls back', () => {
  const back = createTraining(track, { from: readCars(packed()), seed: 9 });
  const { score } = back.best;
  finish(back);
  assert.equal(back.generation, 6);
  assert.equal(back.history.length, 5);
  assert.equal(back.history.at(-1).generation, 5);
  assert.ok(back.best.score >= score);
});

test('what a training starts from is left as it was', () => {
  const from = readCars(packed()), before = again(from);
  finish(createTraining(track, { from }));
  assert.deepEqual(again(from), before);
});

test('a training in its first generation can be packed too', () => {
  const back = createTraining(track, { from: readCars(again(packCars(createTraining(track, { setup: { ...USUAL, count: 25 } })))) });
  assert.equal(back.generation, 1);
  assert.equal(back.best, null);
  assert.equal(back.cars.length, 25);
  assert.equal(back.cars[0].champion, false);
});

test('the setup is packed with the cars, and they go on with it', () => {
  const setup = { count: 20, change: 0.35, strength: 0.7, sensors: 7, range: 40, cells: 9 };
  const t = createTraining(track, { setup, seed: 2 });
  finish(t);
  const read = readCars(again(packCars(t)));
  assert.deepEqual(read.setup, setup);
  const back = createTraining(track, { from: read }), champion = back.cars[0];
  assert.deepEqual(back.setup, setup);
  assert.equal(champion.racer.readings.length, 7);
  assert.deepEqual(champion.brain.sizes, [8, 9, 2]);
  finish(back);
  assert.equal(champion.time, t.history.at(-1).time);
});

test('cars that an earlier version kept have no setup and get the usual one', () => {
  const old = packed();
  delete old.setup;
  assert.deepEqual(readCars(old).setup, USUAL);
  old.brains[0].push(1);
  assert.equal(readCars(old), null);
});

test('a pack that was just made smaller or larger keeps all its cars until the next generation', () => {
  const t = createTraining(track, { setup: { ...USUAL, count: 20 }, seed: 2 });
  t.tune({ count: 30 });
  const back = createTraining(track, { from: readCars(again(packCars(t))) });
  assert.equal(back.cars.length, 20);
  finish(back);
  assert.equal(back.cars.length, 30);
});

test('a long history is thinned, with the first and the last generation kept', () => {
  const history = Array.from({ length: 5000 }, (_, i) => ({ ...trained.history[0], generation: i + 1 }));
  const text = JSON.stringify(packCars({ ...trained, generation: 5001, history }));
  const back = readCars(JSON.parse(text));
  assert.ok(back.history.length <= 200, `${back.history.length}`);
  assert.equal(back.history[0].generation, 1);
  assert.equal(back.history.at(-1).generation, 5000);
});

test('sixty cars take less than 120 KB', () => {
  const size = JSON.stringify(packCars(createTraining(track))).length;
  assert.ok(size < 120000, `${size} characters`);
});

test('even the largest pack with the largest brains takes little of the 5 MB a browser gives', () => {
  const setup = Object.fromEntries(Object.entries(SETTINGS).map(([key, { high }]) => [key, high]));
  const size = JSON.stringify(packCars(createTraining(track, { setup }))).length;
  assert.ok(size < 600000, `${size} characters`);
});

test('anything else is turned down', () => {
  assert.ok(readCars(packed()));
  const spoilt = {
    nothing: () => null,
    text: () => 'cars',
    'no generation': (c) => { delete c.generation; },
    'generation 0': (c) => { c.generation = 0; },
    'half a generation': (c) => { c.generation = 2.5; },
    'no brains': (c) => { c.brains = []; },
    'brains that are no list': (c) => { c.brains = { length: 12 }; },
    'too many brains': (c) => { c.brains = Array(1001).fill(c.brains[0]); },
    'a brain of another size': (c) => { c.brains[3].pop(); },
    'a weight that is no number': (c) => { c.brains[3][5] = '1'; },
    'a missing weight': (c) => { c.brains[3][5] = null; },
    'a weight beyond all measure': (c) => { c.brains[3][5] = 1e300; },
    'a best without weights': (c) => { delete c.best.weights; },
    'a best with a bad weight': (c) => { c.best.weights[0] = null; },
    'a best without metres': (c) => { c.best.metres = null; },
    'negative metres': (c) => { c.best.metres = -1; },
    'a best without a time': (c) => { delete c.best.time; },
    'a best without a score': (c) => { c.best.score = 'high'; },
    'a best of no generation': (c) => { c.best.generation = 0; },
    'a history that is no list': (c) => { c.history = 'long'; },
    'a history with a gap': (c) => { c.history[1] = null; },
    'a history with a bad number': (c) => { c.history[1].metres = null; },
    'a history out of order': (c) => { c.history.reverse(); },
    'a history that goes on into the future': (c) => { c.history.at(-1).generation = c.generation; },
    'a setup beyond its limits': (c) => { c.setup.count = 5000; },
    'a setup for other brains': (c) => { c.setup.sensors = 7; },
    'a setup that is nothing': (c) => { c.setup = null; },
    'a best without a history': (c) => { c.history = []; },
    'a history without its best': (c) => { c.best = null; },
  };
  for (const [what, spoil] of Object.entries(spoilt)) {
    const c = packed(), other = spoil(c);
    assert.equal(readCars(other === undefined ? c : other), null, what);
  }
});

test('what is read is a clean copy', () => {
  const c = packed();
  c.extra = 1; c.best.extra = 1; c.best.finished = 'yes';
  const read = readCars(c);
  assert.deepEqual(Object.keys(read).sort(), ['best', 'brains', 'generation', 'history', 'setup']);
  assert.equal('extra' in read.best, false);
  assert.equal(read.best.finished, false);
  c.brains[0][0] = 99;
  assert.notEqual(read.brains[0].weights[0], 99);
});

test('cars in a file bring their track along', () => {
  const { design, cars } = openFile(carsToFile(here, trained));
  assert.deepEqual(design, { name: firstTrack.name, width: firstTrack.width, points: firstTrack.points });
  assert.deepEqual(cars, readCars(packed()));
});

test('a file with only a track is opened as before', () => {
  const { design, cars } = openFile(toFile(firstTrack));
  assert.equal(design.name, firstTrack.name);
  assert.equal(cars, null);
});

test('other files are turned down in plain words', () => {
  for (const text of ['', 'hello', '{}', '[]', 'null', '{"kind":"ai-racers cars"}']) {
    assert.throws(() => openFile(text), { message: /^This file is not a track or a set of cars made with AI racers\.$/ }, text);
  }
  const damaged = JSON.parse(carsToFile(here, trained));
  damaged.brains[0].pop();
  assert.throws(() => openFile(JSON.stringify(damaged)), { message: /^The cars in this file are damaged\.$/ });
});

test('the garage keeps the cars of each track', () => {
  const s = shelf(), garage = createGarage(s);
  assert.equal(garage.lasting, true);
  assert.equal(garage.load(here), null);
  garage.keep(here, trained);
  const later = createGarage(shelf(s.kept));
  assert.deepEqual(later.load(here), readCars(packed()));
  assert.equal(later.load({ ...here, id: 't1' }), null);
});

test('cars are not given to a track that has changed since', () => {
  const s = shelf(), garage = createGarage(s);
  garage.keep(here, trained);
  assert.equal(garage.load({ ...here, width: here.width + 1 }), null);
  assert.equal(garage.load({ ...here, points: here.points.map(([x, y], i) => (i ? [x, y] : [x + 1, y])) }), null);
  assert.ok(garage.load({ ...here, name: 'Another name' }));
});

test('removing a track takes its cars along, and only those', () => {
  const s = shelf(), garage = createGarage(s);
  garage.keep(here, trained);
  garage.keep({ ...here, id: 't1' }, trained);
  garage.remove('t1');
  assert.equal(garage.load({ ...here, id: 't1' }), null);
  assert.ok(garage.load(here));
  assert.equal(s.kept.size, 1);
});

test('damaged contents of the storage are ignored', () => {
  const s = shelf(), garage = createGarage(s);
  garage.keep(here, trained);
  const [key] = s.kept.keys();
  for (const text of ['', '{', 'null', '7', '{"width":13}']) {
    s.kept.set(key, text);
    assert.equal(garage.load(here), null, text);
  }
  assert.equal(garage.lasting, true);
});

test('a browser that gives no storage or has no room left is noticed, and nothing breaks', () => {
  const none = createGarage(null);
  assert.equal(none.lasting, false);
  none.keep(here, trained);
  assert.equal(none.load(here), null);
  none.remove('first');
  const s = shelf(), garage = createGarage(s);
  garage.keep(here, trained);
  s.full = true;
  garage.keep(here, trained);
  assert.equal(garage.lasting, false);
  assert.ok(garage.load(here), 'the cars kept before are still there');
  s.full = false;
  garage.keep(here, trained);
  assert.equal(garage.lasting, true, 'there is room again');
  const shut = createGarage({ getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } });
  assert.equal(shut.load(here), null);
  assert.equal(shut.lasting, false);
  shut.remove('first');
});
