import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack } from '../src/sim/track.js';
import { segmentsCross } from '../src/sim/geometry.js';
import { firstTrack } from '../src/data/first-track.js';
import { CAR } from '../src/sim/car.js';

const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const RING = { width: 10, points: [[40, 0], [0, 40], [-40, 0], [0, -40]] };
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** One over the radius at each point; above zero for a right bend. */
const bendsOf = (centre) => centre.map((p, i) => {
  const q = centre[(i + 1) % centre.length], r = centre[(i + 2) % centre.length];
  const a = Math.atan2(q.y - p.y, q.x - p.x), b = Math.atan2(r.y - q.y, r.x - q.x);
  return Math.atan2(Math.sin(b - a), Math.cos(b - a)) / gap(q, r);
});
const tightest = (centre) => 1 / Math.max(...bendsOf(centre).map(Math.abs));

test('the middle line passes through every point of the design', () => {
  const track = buildTrack(RING);
  for (const [x, y] of RING.points) {
    const d = Math.min(...track.centre.map((p) => gap(p, { x, y })));
    assert.ok(d < 1.5, `${d} m away from ${x},${y}`);
  }
});

test('the middle line is a closed loop of even steps', () => {
  const { centre } = buildTrack(RING);
  const steps = centre.map((p, i) => gap(p, centre[(i + 1) % centre.length]));
  assert.ok(Math.max(...steps) / Math.min(...steps) < 1.05, `${Math.min(...steps)} to ${Math.max(...steps)}`);
});

test('the length is that of one lap along the middle', () => {
  const points = Array.from({ length: 16 }, (_, i) => [40 * Math.cos((i * Math.PI) / 8), 40 * Math.sin((i * Math.PI) / 8)]);
  near(buildTrack({ width: 10, points }).length, 2 * Math.PI * 40, 2);
});

test('a sharp corner in the design comes out as a bend a car can follow', () => {
  const { centre } = buildTrack({ width: 10, points: [[0, 0], [30, 0], [60, 0], [60, 30], [60, 60], [30, 60], [0, 60], [0, 30]] });
  assert.ok(tightest(centre) > 6, `radius ${tightest(centre)}`);
});

test('both edges stay half a width from the middle', () => {
  const { centre, left, right } = buildTrack(RING);
  centre.forEach((p, i) => { near(gap(p, left[i]), 5, 1e-9); near(gap(p, right[i]), 5, 1e-9); });
});

test('left and right are as the driver sees them', () => {
  // On the screen this ring runs clockwise, so its inside is to the right.
  const { left, right } = buildTrack(RING);
  assert.ok(Math.hypot(left[0].x, left[0].y) > Math.hypot(right[0].x, right[0].y));
});

test('the walls close both edges without a gap', () => {
  const { walls, centre } = buildTrack(RING);
  assert.equal(walls.length, 2 * centre.length);
  const ends = new Set(walls.map((w) => `${w.bx},${w.by}`));
  for (const w of walls) assert.ok(ends.has(`${w.ax},${w.ay}`), 'a wall starts where none ends');
});

test('the start lies on the middle line and points along the track', () => {
  const { start, centre } = buildTrack(RING);
  assert.deepEqual([start.x, start.y], [centre[0].x, centre[0].y]);
  const to = centre[1];
  near(Math.cos(start.heading - Math.atan2(to.y - start.y, to.x - start.x)), 1, 0.01);
});

test('the first track: its walls never cross each other', () => {
  const { walls } = buildTrack(firstTrack);
  for (let i = 0; i < walls.length; i++) {
    for (let j = i + 1; j < walls.length; j++) {
      const a = walls[i], b = walls[j];
      const joined = (a.bx === b.ax && a.by === b.ay) || (b.bx === a.ax && b.by === a.ay);
      if (!joined) assert.ok(!segmentsCross(a.ax, a.ay, a.bx, a.by, b.ax, b.ay, b.bx, b.by), `walls ${i} and ${j} cross`);
    }
  }
});

test('the first track fits its ground with room around it', () => {
  const { walls } = buildTrack(firstTrack);
  for (const w of walls) {
    assert.ok(w.ax > 3 && w.ax < firstTrack.ground.width - 3, `x ${w.ax}`);
    assert.ok(w.ay > 3 && w.ay < firstTrack.ground.height - 3, `y ${w.ay}`);
  }
});

test('the first track has no bend so tight that its inner edge folds', () => {
  const { centre } = buildTrack(firstTrack);
  assert.ok(tightest(centre) > firstTrack.width / 2 + 2, `radius ${tightest(centre)}`);
});

test('the first track turns both ways, and too tightly in places for full speed', () => {
  const { centre } = buildTrack(firstTrack);
  const bends = bendsOf(centre);
  const flatOut = CAR.grip / CAR.topSpeed ** 2;
  assert.ok(Math.max(...bends) > flatOut * 2, 'no right bend that needs braking');
  assert.ok(Math.min(...bends) < -flatOut * 2, 'no left bend that needs braking');
});
