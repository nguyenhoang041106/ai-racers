import test from 'node:test';
import assert from 'node:assert/strict';
import { createTraining, TRAINING } from '../src/learn/training.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const DT = 1 / 60;
const track = buildTrack(firstTrack);
const brain = (throttle, steer) => ({ sizes: [6, 2], weights: [...throttle, ...steer] });
// Written by hand: drives towards the free side, and faster the more room there is ahead.
const SAFE = brain([0, 0, 4, 0, 0, -10, 1], [-2, -4, 0, 4, 2, 0, 0]);
const FASTER = brain([0, 0, 6, 0, 0, -10, 0], [-2, -4, 0, 4, 2, 0, 0]);
const FLAT_OUT = brain([0, 0, 0, 0, 0, 0, 9], [0, 0, 0, 0, 0, 0, 0]);
const PARKED = brain([0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]);
const BACKWARDS = brain([0, 0, 0, 0, 0, 0, -9], [0, 0, 0, 0, 0, 0, 0]);

const training = (brains, more = {}) => createTraining(track, { count: brains?.length ?? 12, brains, seed: 1, ...more });
/** Runs to the end of the present generation. */
function finish(t) {
  const { generation } = t;
  for (let i = 0; t.generation === generation; i++) {
    assert.ok(i < 60 * 200, 'the generation never ends');
    t.step(DT);
  }
  return t.history.at(-1);
}

test('all cars of a generation begin together at the start, all of them driving', () => {
  const t = training();
  assert.equal(t.generation, 1);
  assert.equal(t.cars.length, 12);
  assert.equal(t.driving(), 12);
  assert.ok(t.cars.every(({ racer: { car } }) => car.x === track.start.x && car.y === track.start.y));
  assert.deepEqual(t.history, []);
  assert.equal(t.best, null);
});

test('a car that hits the wall is out, the others drive on', () => {
  const t = training([FLAT_OUT, SAFE]);
  for (let i = 0; i < 60 * 15; i++) t.step(DT);
  assert.deepEqual(t.cars.map((c) => c.state), ['crashed', 'driving']);
  assert.equal(t.driving(), 1);
});

test('cars that stand still or go backwards are taken out after a few seconds', () => {
  const t = training([PARKED, BACKWARDS, SAFE]);
  for (let i = 0; i < 60 * (TRAINING.patience + 1); i++) t.step(DT);
  assert.notEqual(t.cars[0].state, 'driving');
  assert.notEqual(t.cars[1].state, 'driving');
  assert.equal(t.cars[2].state, 'driving');
});

test('two laps without a crash finish the run, with its time', () => {
  const t = training([SAFE, FLAT_OUT]);
  const run = finish(t);
  assert.equal(run.finished, true);
  assert.equal(run.metres, TRAINING.laps * track.length);
  assert.ok(run.time > 80 && run.time < 120, `${run.time} s`);
});

test('further is better, and among those who finish, faster is better', () => {
  const t = training([PARKED, FLAT_OUT, SAFE, FASTER]);
  const scores = () => t.cars.map((c) => c.score);
  let last;
  while (t.generation === 1) { last = t.cars; t.step(DT); }
  const [parked, flatOut, safe, faster] = last.map((c) => c.score);
  assert.ok(parked < flatOut && flatOut < safe && safe < faster, [parked, flatOut, safe, faster].join(', '));
  assert.equal(scores().length, 4);
});

test('going round in reverse earns nothing', () => {
  const t = training([BACKWARDS, SAFE]);
  for (let i = 0; i < 60 * 3; i++) t.step(DT);
  assert.equal(t.cars[0].metres, 0);
});

test('the best brain leads the next generation and drives the very same run again', () => {
  const t = training([FLAT_OUT, SAFE, PARKED, FASTER, FLAT_OUT, PARKED, FLAT_OUT, PARKED]);
  const first = finish(t);
  assert.deepEqual(t.cars[0].racer.car.crashed, false);
  assert.equal(t.cars[0].brain, first.brain);
  assert.equal(t.cars[0].champion, true);
  assert.equal(t.cars.filter((c) => c.champion).length, 1);
  const champion = t.cars[0];
  finish(t);
  assert.equal(champion.time, first.time);
});

test('the best run is never lost from one generation to the next', () => {
  const t = training(null, { count: 20 });
  for (let g = 0; g < 12; g++) finish(t);
  assert.equal(t.generation, 13);
  assert.equal(t.history.length, 12);
  t.history.forEach((h, i) => {
    assert.equal(h.generation, i + 1);
    assert.ok(i === 0 || h.score >= t.history[i - 1].score, `generation ${i + 1} fell back`);
  });
  assert.equal(t.best.score, t.history.at(-1).score);
});

test('the best run tells the generation that first drove it', () => {
  const t = training([SAFE, PARKED, PARKED, PARKED, PARKED, PARKED, PARKED, PARKED], { count: 8 });
  const { score } = finish(t);
  finish(t);
  assert.equal(t.best.generation, t.best.score === score ? 1 : 2);
});

test('the leader is the car still driving that has come furthest', () => {
  const t = training([PARKED, SAFE, FLAT_OUT]);
  for (let i = 0; i < 60; i++) t.step(DT);
  assert.equal(t.leader(), t.cars[2]);
  for (let i = 0; i < 60 * 15; i++) t.step(DT);
  assert.equal(t.leader(), t.cars[1]);
});

test('the same seed gives the same training, another seed another', () => {
  const run = (seed) => { const t = training(null, { count: 10, seed }); finish(t); finish(t); return t.history.map((h) => h.score); };
  assert.deepEqual(run(5), run(5));
  assert.notDeepEqual(run(5), run(6));
});

test('learning works: from crashing in the first bends to two clean laps', () => {
  const t = createTraining(track, { seed: 7 });
  const first = finish(t);
  assert.equal(first.finished, false);
  while (!t.best.finished && t.generation <= 60) finish(t);
  assert.equal(t.best.finished, true, `after 60 generations only ${t.best.metres.toFixed()} m`);
});

test('the best of the last generation leads as long as it drives, even with others in front', () => {
  const t = training([FLAT_OUT, SAFE, FLAT_OUT, PARKED, PARKED, PARKED, PARKED, PARKED]);
  finish(t);
  let overtaken = 0;
  for (let i = 0; i < 60 * 4; i++) {
    t.step(DT);
    assert.equal(t.leader(), t.cars[0]);
    overtaken += t.cars.some((c) => c.metres > t.cars[0].metres);
  }
  assert.ok(overtaken > 0, 'nobody was ever in front');
});

test('a car that only crawls round is stopped at the time limit', () => {
  const crawl = brain([0, 0, 0, 0, 0, -10, 1.7], [-2, -4, 0, 4, 2, 0, 0]);
  const run = finish(training([crawl]));
  assert.equal(run.finished, false);
  assert.ok(Math.abs(run.time - TRAINING.limit) < 0.1, `${run.time} s`);
});
