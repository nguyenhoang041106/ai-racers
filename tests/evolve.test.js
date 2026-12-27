import test from 'node:test';
import assert from 'node:assert/strict';
import { randomFrom } from '../src/learn/random.js';
import { randomBrain } from '../src/learn/brain.js';
import { firstGeneration, nextGeneration, EVOLUTION } from '../src/learn/evolve.js';
import { USUAL } from '../src/learn/setup.js';

const SIZES = [6, 6, 2];
const scored = (seed = 1, count = 20) => {
  const random = randomFrom(seed);
  return Array.from({ length: count }, (_, i) => ({ brain: randomBrain(SIZES, random), score: (i * 7) % count }));
};
const breed = (old, random, more) => nextGeneration(old, random, { ...USUAL, count: old.length, ...more });
const best = (list) => [...list].sort((a, b) => b.score - a.score)[0].brain;

test('the first generation has the wanted size and no two equal brains', () => {
  const pack = firstGeneration(SIZES, 30, randomFrom(1));
  assert.equal(pack.length, 30);
  assert.equal(new Set(pack.map((b) => b.weights.join())).size, 30);
});

test('the next generation is as large, and the best brain leads it unchanged', () => {
  const old = scored(), next = breed(old, randomFrom(2));
  assert.equal(next.length, old.length);
  assert.deepEqual(next[0], best(old));
});

test('the runners-up stay too, in order', () => {
  const old = scored(), next = breed(old, randomFrom(2));
  const ranked = [...old].sort((a, b) => b.score - a.score).map((s) => s.brain);
  assert.deepEqual(next.slice(0, EVOLUTION.keep), ranked.slice(0, EVOLUTION.keep));
});

test('the old brains are left as they were', () => {
  const old = scored(), copy = structuredClone(old);
  breed(old, randomFrom(2));
  assert.deepEqual(old, copy);
});

test('children resemble their parents: most weights of the pack come from the best few', () => {
  const old = scored(1, 60), next = breed(old, randomFrom(2));
  const parents = [...old].sort((a, b) => b.score - a.score).slice(0, Math.ceil(60 * EVOLUTION.parents)).map((s) => s.brain);
  const children = next.slice(EVOLUTION.keep, 60 - EVOLUTION.newcomers);
  for (const c of children) {
    const unchanged = c.weights.filter((w, i) => parents.some((p) => p.weights[i] === w)).length;
    assert.ok(unchanged > c.weights.length * 0.3, `only ${unchanged} weights are inherited`);
  }
  assert.ok(children.some((c) => c.weights.some((w, i) => !parents.some((p) => p.weights[i] === w))), 'nothing mutated');
});

test('some newcomers with fresh brains join every time', () => {
  const old = scored(1, 60), next = breed(old, randomFrom(2));
  const known = (b) => b.weights.some((w, i) => old.some((o) => o.brain.weights[i] === w));
  assert.equal(next.slice(-EVOLUTION.newcomers).filter(known).length, 0);
});

test('a child has weights from both of its parents', () => {
  // Every brain has one number for all of its weights, so a weight tells whose it is.
  const old = Array.from({ length: 20 }, (_, i) => ({ brain: { sizes: SIZES, weights: Array(56).fill(i) }, score: i }));
  const children = breed(old, randomFrom(3)).slice(EVOLUTION.keep, 20 - EVOLUTION.newcomers);
  const parents = children.map(({ weights }) => new Set(weights.filter(Number.isInteger)).size);
  assert.ok(parents.every((n) => n <= 2), parents.join());
  assert.ok(parents.filter((n) => n === 2).length > children.length / 3, parents.join());
});

test('the pack grows or shrinks to the wanted size, the best brains first', () => {
  const old = scored(1, 60), ranked = [...old].sort((a, b) => b.score - a.score).map((s) => s.brain);
  for (const count of [20, 100]) {
    const next = breed(old, randomFrom(2), { count });
    assert.equal(next.length, count);
    assert.deepEqual(next.slice(0, EVOLUTION.keep), ranked.slice(0, EVOLUTION.keep));
    const known = (b) => b.weights.some((w, i) => old.some((o) => o.brain.weights[i] === w));
    assert.equal(next.filter((b) => !known(b)).length, EVOLUTION.newcomers);
  }
});

/** What mutation did to the children: the share of weights that moved, and how far they went on average. */
function mutation(more) {
  const old = Array.from({ length: 60 }, (_, i) => ({ brain: { sizes: SIZES, weights: Array(56).fill(0) }, score: i }));
  const weights = breed(old, randomFrom(4), more).slice(EVOLUTION.keep, 60 - EVOLUTION.newcomers).flatMap((b) => b.weights);
  const moved = weights.filter((w) => w !== 0);
  return { share: moved.length / weights.length, far: Math.sqrt(moved.reduce((sum, w) => sum + w * w, 0) / moved.length) };
}

test('the setup says how many weights of a child change, and how far they move', () => {
  const near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} instead of ${b}`);
  for (const [change, strength] of [[0.05, 1], [0.2, 0.4], [0.5, 0.1]]) {
    const { share, far } = mutation({ change, strength });
    near(share, change, 0.03);
    near(far, strength, strength * 0.12);
  }
});
