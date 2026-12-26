import test from 'node:test';
import assert from 'node:assert/strict';
import { thin } from '../src/app/chart.js';

const points = (n) => Array.from({ length: n }, (_, i) => ({ generation: i + 1, value: i }));

test('a short history is drawn whole', () => {
  assert.deepEqual(thin(points(50), 200), points(50));
});

test('a long history is thinned out evenly, and keeps its first and last point', () => {
  const all = points(5000), few = thin(all, 200);
  assert.equal(few.length, 200);
  assert.equal(few[0], all[0]);
  assert.equal(few.at(-1), all.at(-1));
  const steps = few.slice(1).map((p, i) => p.generation - few[i].generation);
  assert.ok(Math.max(...steps) - Math.min(...steps) <= 1);
});
