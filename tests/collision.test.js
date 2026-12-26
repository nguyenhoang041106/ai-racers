import test from 'node:test';
import assert from 'node:assert/strict';
import { hitsWall } from '../src/sim/collision.js';
import { wallGrid } from '../src/sim/walls.js';
import { createCar } from '../src/sim/car.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const car = createCar({ x: 0, y: 0, heading: 0 }); // reaches 2.1 m ahead and 1 m to each side
const wall = (ax, ay, bx, by) => wallGrid([{ ax, ay, bx, by }]);

test('a wall just ahead of the nose is not touched', () => {
  assert.equal(hitsWall(car, wall(2.11, -5, 2.11, 5)), false);
});

test('a wall through the nose is hit', () => {
  assert.equal(hitsWall(car, wall(2.09, -5, 2.09, 5)), true);
});

test('a wall beside the car is hit only when the body reaches it', () => {
  assert.equal(hitsWall(car, wall(-9, 1.01, 9, 1.01)), false);
  assert.equal(hitsWall(car, wall(-9, 0.99, 9, 0.99)), true);
});

test('turning the car in place can bring a corner into a wall', () => {
  const side = wall(-9, 1.5, 9, 1.5);
  assert.equal(hitsWall(car, side), false);
  assert.equal(hitsWall({ ...car, heading: Math.PI / 4 }, side), true);
});

test('a short wall that lies wholly under the car is hit too', () => {
  assert.equal(hitsWall(car, wall(-0.2, 0, 0.2, 0)), true);
});

test('any one of many walls is enough', () => {
  assert.equal(hitsWall(car, wallGrid([{ ax: 50, ay: 0, bx: 50, by: 5 }, { ax: 2, ay: -5, bx: 2, by: 5 }])), true);
  assert.equal(hitsWall(car, wallGrid([])), false);
});

test('a car anywhere on the middle line of the first track is clear of the walls', () => {
  const { centre, grid } = buildTrack(firstTrack);
  centre.forEach((p, i) => {
    const q = centre[(i + 1) % centre.length];
    assert.equal(hitsWall(createCar({ ...p, heading: Math.atan2(q.y - p.y, q.x - p.x) }), grid), false, `at ${p.x},${p.y}`);
  });
});
