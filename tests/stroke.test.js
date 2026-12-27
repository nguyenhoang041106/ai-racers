import test from 'node:test';
import assert from 'node:assert/strict';
import { pointsFromStroke } from '../src/editor/stroke.js';
import { checkTrack } from '../src/sim/check-track.js';
import { firstTrack } from '../src/data/first-track.js';
import { loop } from './helpers-tracks.js';

const ground = firstTrack.ground;
const make = (stroke, width = 12) => pointsFromStroke(stroke, width, ground);
const problems = (points, width = 12) => checkTrack({ points, width }, ground).problems.map((p) => p.kind);
const nearest = (line, x, y) => Math.min(...line.map((p) => Math.hypot(p.x - x, p.y - y)));

test('a drawn loop becomes a drivable track that follows the drawing', () => {
  const stroke = loop([[3, 0.15]]), points = make(stroke);
  assert.deepEqual(problems(points), []);
  assert.ok(points.length >= 10 && points.length <= 40, `${points.length} points`);
  for (const [x, y] of points) assert.ok(nearest(stroke, x, y) < 5, `${x},${y} is ${nearest(stroke, x, y)} m off`);
});

test('it starts where the drawing started and goes the same way', () => {
  const stroke = loop([[3, 0.1]]);
  const [a, b] = make(stroke);
  assert.ok(Math.hypot(a[0] - stroke[0].x, a[1] - stroke[0].y) < 5);
  assert.ok(b[1] > a[1], 'the loop is drawn downwards from its right end');
  const [c, d] = make([...stroke].reverse());
  assert.ok(d[1] < c[1]);
});

test('a shaky hand and few reported places do no harm', () => {
  assert.deepEqual(problems(make(loop([[3, 0.12]], { shake: 1.5 }))), []);
  assert.deepEqual(problems(make(loop([[3, 0.12]], { points: 30 }))), []);
});

test('corners drawn too sharp are rounded off just enough', () => {
  const corners = [{ x: 40, y: 30 }, { x: 160, y: 30 }, { x: 160, y: 95 }, { x: 40, y: 95 }];
  const box = corners.flatMap((a, i) => { const b = corners[(i + 1) % 4]; return Array.from({ length: 30 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / 30, y: a.y + ((b.y - a.y) * k) / 30 })); });
  const points = make(box);
  assert.deepEqual(problems(points), []);
  const line = checkTrack({ points, width: 12 }, ground).track.centre;
  assert.ok(nearest(line, 160, 30) < 12, `the corner is cut by ${nearest(line, 160, 30)} m`);
});

test('a loop that is not quite closed is closed', () => {
  assert.deepEqual(problems(make(loop([], {}).slice(0, 215))), []);
});

test('drawing over the edge of the ground keeps the track inside', () => {
  assert.ok(!problems(make(loop([], { rx: 110, ry: 70 }))).includes('outside'));
});

test('a click or a short scratch is no track', () => {
  assert.equal(make([{ x: 50, y: 50 }]), null);
  assert.equal(make([{ x: 50, y: 50 }, { x: 60, y: 52 }]), null);
  assert.equal(make([]), null);
});

test('the points are plain numbers with one decimal, fit for a file', () => {
  for (const p of make(loop())) for (const v of p) assert.equal(v, Math.round(v * 10) / 10);
});

test('drawing on past the start, or crossing the own beginning, closes at the nearest place', () => {
  const full = loop([[3, 0.1]]), again = full.slice(0, 18);
  const crossing = Array.from({ length: 12 }, (_, i) => ({ x: full[0].x + 4 - i, y: full[0].y + 6 + i }));
  for (const [how, stroke] of [
    ['on the same line', [...full, ...again]],
    ['3 m beside it', [...full, ...again.map((p) => ({ x: p.x + 3, y: p.y }))]],
    ['across the first stretch', [...full.slice(0, 232), ...crossing]],
  ]) {
    const points = make(stroke), { track, problems: found } = checkTrack({ points, width: 12 }, ground);
    assert.deepEqual(found, [], how);
    const off = Math.max(...full.map((p) => nearest(track.centre, p.x, p.y)));
    assert.ok(off < 5, `${how}: the track is up to ${off.toFixed(1)} m off the drawing`);
  }
});
