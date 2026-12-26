import test from 'node:test';
import assert from 'node:assert/strict';
import { raySegment, segmentsCross } from '../src/sim/geometry.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const wall = (ax, ay, bx, by) => ({ ax, ay, bx, by });

test('a ray meets a wall straight ahead at the right distance', () => {
  near(raySegment(0, 0, 1, 0, wall(10, -5, 10, 5)), 10);
});

test('a slanted ray meets a wall at the length along the ray, not along an axis', () => {
  const d = Math.SQRT1_2;
  near(raySegment(0, 0, d, d, wall(10, 0, 10, 20)), 10 * Math.SQRT2);
});

test('a ray meets a slanted wall where the two lines cross', () => {
  near(raySegment(0, 0, 1, 0, wall(2, -2, 8, 4)), 4);
});

test('a wall behind the ray is not seen', () => {
  assert.equal(raySegment(0, 0, 1, 0, wall(-10, -5, -10, 5)), Infinity);
});

test('a ray that passes beside the end of a wall misses it', () => {
  assert.equal(raySegment(0, 0, 1, 0, wall(10, 0.001, 10, 5)), Infinity);
});

test('a ray through the exact end of a wall hits, so no gap opens where two walls join', () => {
  near(raySegment(0, 0, 1, 0, wall(10, 0, 10, 5)), 10);
  near(raySegment(0, 0, 1, 0, wall(10, -5, 10, 0)), 10);
});

test('a ray beside a parallel wall misses it', () => {
  assert.equal(raySegment(0, 0, 1, 0, wall(5, 1, 9, 1)), Infinity);
});

test('a ray that starts on a wall reads zero', () => {
  near(raySegment(10, 0, 1, 0, wall(10, -5, 10, 5)), 0);
});

test('the direction in which a wall is listed does not matter', () => {
  near(raySegment(1, 2, 0.6, 0.8, wall(4, 0, 4, 20)), raySegment(1, 2, 0.6, 0.8, wall(4, 20, 4, 0)));
});

test('crossing segments are found', () => {
  assert.equal(segmentsCross(0, 0, 10, 10, 0, 10, 10, 0), true);
});

test('segments whose lines cross only beyond their ends do not cross', () => {
  assert.equal(segmentsCross(0, 0, 1, 1, 0, 10, 10, 0), false);
});

test('segments that only touch at an end count as crossing', () => {
  assert.equal(segmentsCross(0, 0, 5, 0, 5, -5, 5, 5), true);
});

test('parallel segments beside each other do not cross', () => {
  assert.equal(segmentsCross(0, 0, 10, 0, 0, 1, 10, 1), false);
});

test('segments on one line cross only where they overlap', () => {
  assert.equal(segmentsCross(0, 0, 10, 0, 5, 0, 15, 0), true);
  assert.equal(segmentsCross(0, 0, 4, 0, 5, 0, 15, 0), false);
});
