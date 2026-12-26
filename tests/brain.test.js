import test from 'node:test';
import assert from 'node:assert/strict';
import { randomFrom, bell } from '../src/learn/random.js';
import { randomBrain, think, brainDriver, weightCount } from '../src/learn/brain.js';

const near = (a, b, e = 1e-12) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('the same seed gives the same random numbers, another seed others', () => {
  const take = (s) => { const r = randomFrom(s); return Array.from({ length: 5 }, r); };
  assert.deepEqual(take(7), take(7));
  assert.notDeepEqual(take(7), take(8));
  assert.ok(take(7).every((v) => v >= 0 && v < 1));
});

test('bell gives numbers around zero with a spread of one', () => {
  const r = randomFrom(3), v = Array.from({ length: 20000 }, () => bell(r));
  const mean = v.reduce((a, b) => a + b) / v.length;
  near(mean, 0, 0.03);
  near(Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length), 1, 0.03);
});

test('a brain has one weight for every link and one for the bias of every cell', () => {
  assert.equal(weightCount([2, 3, 1]), 2 * 3 + 3 + 3 * 1 + 1);
  assert.equal(randomBrain([2, 3, 1], randomFrom(1)).weights.length, 13);
});

test('thinking gives what the sums on paper give', () => {
  // One hidden cell: tanh(0.5*a - 1*b + 0.25); one output: tanh(2*h - 0.5).
  const brain = { sizes: [2, 1, 1], weights: [0.5, -1, 0.25, 2, -0.5] };
  near(think(brain, [0.6, 0.2])[0], Math.tanh(2 * Math.tanh(0.5 * 0.6 - 0.2 + 0.25) - 0.5));
});

test('two outputs use their own weights', () => {
  const brain = { sizes: [1, 2], weights: [1, 0, -2, 0.5] };
  const [a, b] = think(brain, [0.3]);
  near(a, Math.tanh(0.3));
  near(b, Math.tanh(-0.6 + 0.5));
});

test('a brain drives: it gives a throttle and a steer from -1 to 1', () => {
  const view = { readings: [6, 9, 60, 9, 6].map((distance) => ({ distance })), speed: 10 };
  for (let seed = 0; seed < 50; seed++) {
    const c = brainDriver(randomBrain([6, 6, 2], randomFrom(seed)), 60)(view);
    assert.deepEqual(Object.keys(c).sort(), ['steer', 'throttle']);
    assert.ok(Math.abs(c.steer) <= 1 && Math.abs(c.throttle) <= 1);
  }
});

test('every sensor and the speed make a difference to what a brain does', () => {
  const drive = brainDriver(randomBrain([6, 6, 2], randomFrom(5)), 60);
  const view = (i, by) => ({ readings: [6, 9, 40, 9, 6].map((d, k) => ({ distance: d + (k === i ? by : 0) })), speed: 10 + (i === 5 ? by : 0) });
  const base = drive(view(-1, 0));
  for (let i = 0; i < 6; i++) assert.notDeepEqual(drive(view(i, 3)), base, `input ${i} is ignored`);
});
