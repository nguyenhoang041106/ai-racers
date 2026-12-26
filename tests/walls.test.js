import test from 'node:test';
import assert from 'node:assert/strict';
import { wallGrid } from '../src/sim/walls.js';
import { raySegment } from '../src/sim/geometry.js';
import { randomFrom } from '../src/learn/random.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const { walls } = buildTrack(firstTrack);
const slow = (list, x, y, dx, dy, range) => {
  const d = Math.min(Infinity, ...list.map((w) => raySegment(x, y, dx, dy, w)));
  return d <= range ? d : Infinity;
};

test('a ray through the grid finds exactly the wall that a look at every wall finds', () => {
  const grid = wallGrid(walls), random = randomFrom(1);
  for (let i = 0; i < 4000; i++) {
    const x = random() * 220 - 10, y = random() * 145 - 10, a = random() * 2 * Math.PI, range = 5 + random() * 100;
    const dx = Math.cos(a), dy = Math.sin(a);
    assert.equal(grid.ray(x, y, dx, dy, range), slow(walls, x, y, dx, dy, range), `from ${x},${y} towards ${a}`);
  }
});

test('rays along the axes and from the very edge of a grid cell work as well', () => {
  const grid = wallGrid(walls);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let x = 0; x <= 200; x += 5) {
      for (let y = 0; y <= 125; y += 5) assert.equal(grid.ray(x, y, dx, dy, 300), slow(walls, x, y, dx, dy, 300));
    }
  }
});

test('the walls near a place include every wall that comes within reach', () => {
  const grid = wallGrid(walls), random = randomFrom(2);
  for (let i = 0; i < 500; i++) {
    const x = random() * 200, y = random() * 125, reach = 2.5, near = new Set(grid.near(x, y, reach));
    for (const w of walls) {
      const l2 = (w.bx - w.ax) ** 2 + (w.by - w.ay) ** 2;
      const t = Math.max(0, Math.min(1, ((x - w.ax) * (w.bx - w.ax) + (y - w.ay) * (w.by - w.ay)) / l2));
      if (Math.hypot(w.ax + t * (w.bx - w.ax) - x, w.ay + t * (w.by - w.ay) - y) <= reach) assert.ok(near.has(w));
    }
  }
});

test('without walls every ray runs free', () => {
  assert.equal(wallGrid([]).ray(0, 0, 1, 0, 50), Infinity);
  assert.deepEqual([...wallGrid([]).near(0, 0, 5)], []);
});

test('a near wall counts even if a far one was met first on the way', () => {
  // The long slanting wall passes by the start of the ray, but crosses the ray only at 40 m.
  const grid = wallGrid([{ ax: 0, ay: -20, bx: 80, by: 20 }, { ax: 20, ay: -1, bx: 20, by: 1 }]);
  assert.equal(grid.ray(0, 0, 1, 0, 60), 20);
});
