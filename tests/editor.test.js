import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditor } from '../src/editor/editor.js';
import { firstTrack } from '../src/data/first-track.js';
import { loop } from './helpers-tracks.js';

const ground = firstTrack.ground, REACH = 3;
const OVAL = { width: 12, points: [[60, 30], [100, 25], [140, 30], [165, 60], [140, 95], [100, 100], [60, 95], [35, 60]] };
const drag = (e, from, to) => { e.press(...from, REACH); e.move(...to); e.release(); };
const draw = (e, stroke) => { e.press(stroke[0].x, stroke[0].y, REACH); stroke.slice(1).forEach((p) => e.move(p.x, p.y)); e.release(); };

test('an empty editor has nothing to save yet', () => {
  const e = createEditor(ground);
  assert.equal(e.empty, true);
  assert.equal(e.track, null);
  assert.equal(e.ready, false);
});

test('drawing a loop in one go makes a track', () => {
  const e = createEditor(ground), stroke = loop([[3, 0.1]]);
  e.press(stroke[0].x, stroke[0].y, REACH);
  stroke.slice(1, 100).forEach((p) => e.move(p.x, p.y));
  assert.equal(e.stroke.length, 100);
  stroke.slice(100).forEach((p) => e.move(p.x, p.y));
  e.release();
  assert.equal(e.stroke, null);
  assert.equal(e.empty, false);
  assert.equal(e.ready, true);
  assert.ok(e.track.length > 300);
});

test('a click on the empty ground makes nothing', () => {
  const e = createEditor(ground);
  drag(e, [50, 50], [52, 50]);
  assert.equal(e.empty, true);
  assert.equal(e.canUndo, false);
});

test('a given design is edited as a copy', () => {
  const before = structuredClone(OVAL), e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, 35]);
  assert.deepEqual(OVAL, before);
  assert.deepEqual(e.design().points[1], [100, 35]);
  assert.deepEqual(e.design().points[2], [140, 30]);
});

test('a point is picked up when pressed close to it, and moves by as much as the hand', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [102, 25], [102, 33]);
  assert.deepEqual(e.design().points[1], [100, 33]);
  assert.equal(e.selected, 1);
});

test('the track follows while the point is still held', () => {
  const e = createEditor(ground, OVAL), before = e.track;
  e.press(100, 25, REACH);
  e.move(100, 40);
  assert.notEqual(e.track, before);
  assert.ok(e.track.centre.some((p) => Math.hypot(p.x - 100, p.y - 40) < 3));
});

test('pressing on the track between two points adds one there, in the right place of the order', () => {
  const e = createEditor(ground, OVAL);
  const p = e.track.centre.reduce((a, b) => (Math.hypot(b.x - 120, b.y - 97) < Math.hypot(a.x - 120, a.y - 97) ? b : a));
  drag(e, [p.x, p.y], [p.x, p.y]);
  const { points } = e.design();
  assert.equal(points.length, 9);
  assert.ok(Math.abs(points[5][0] - 120) < 3, JSON.stringify(points));
  assert.equal(e.selected, 5);
});

test('a point can be added on the last stretch, between the last point and the first', () => {
  const e = createEditor(ground, OVAL);
  const p = e.track.centre.at(-6);
  drag(e, [p.x, p.y], [p.x, p.y]);
  const { points } = e.design();
  assert.deepEqual(points[0], OVAL.points[0]);
  assert.ok(Math.hypot(points[8][0] - p.x, points[8][1] - p.y) < 0.2);
});

test('pressing beside the track only lets go of the chosen point', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, 25]);
  drag(e, [100, 62], [120, 62]);
  assert.equal(e.selected, null);
  assert.deepEqual(e.design().points, OVAL.points);
});

test('the chosen point can be taken out, but not below four points', () => {
  const e = createEditor(ground, OVAL);
  e.remove();
  assert.equal(e.design().points.length, 8, 'none is chosen');
  for (let i = 0; i < 8; i++) { const [x, y] = e.design().points[1]; drag(e, [x, y], [x, y]); e.remove(); }
  assert.equal(e.design().points.length, 4);
});

test('the start can be moved to the chosen point, the track staying the same', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [140, 95], [140, 95]);
  e.startHere();
  assert.deepEqual(e.design().points, [...OVAL.points.slice(4), ...OVAL.points.slice(0, 4)]);
  assert.equal(e.selected, 0);
});

test('turning the direction round keeps the start', () => {
  const e = createEditor(ground, OVAL), { heading } = e.track.start;
  e.reverse();
  assert.deepEqual(e.design().points[0], OVAL.points[0]);
  assert.deepEqual(e.design().points[1], OVAL.points[7]);
  assert.ok(Math.cos(e.track.start.heading - heading) < -0.9);
});

test('the width can be changed', () => {
  const e = createEditor(ground, OVAL);
  e.setWidth(9);
  assert.equal(e.design().width, 9);
  assert.equal(e.track.width, 9);
});

test('undo takes back one act at a time, a whole drag counting as one', () => {
  const e = createEditor(ground, OVAL);
  assert.equal(e.canUndo, false);
  e.press(100, 25, REACH); e.move(100, 30); e.move(100, 36); e.release();
  e.setWidth(10);
  e.undo();
  assert.equal(e.design().width, 12);
  assert.deepEqual(e.design().points[1], [100, 36]);
  e.undo();
  assert.deepEqual(e.design().points, OVAL.points);
  assert.equal(e.canUndo, false);
  e.undo();
  assert.deepEqual(e.design().points, OVAL.points);
});

test('only choosing a point is nothing to undo', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, 25]);
  assert.equal(e.canUndo, false);
});

test('clearing lets you draw again, and can be undone', () => {
  const e = createEditor(ground, OVAL);
  e.clear();
  assert.equal(e.empty, true);
  draw(e, loop());
  assert.equal(e.ready, true);
  e.undo();
  assert.equal(e.empty, true);
  e.undo();
  assert.deepEqual(e.design().points, OVAL.points);
});

test('a track with a problem is shown but not ready', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, 100]);
  assert.ok(e.track);
  assert.ok(e.problems.length > 0);
  assert.equal(e.ready, false);
});

test('a point cannot be dragged off the ground', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, -500]);
  assert.ok(e.design().points[1][1] >= 0);
});

test('a stroke that is too short is told, until the next try', () => {
  const e = createEditor(ground);
  drag(e, [50, 50], [70, 50]);
  assert.equal(e.missed, true);
  e.press(60, 60, REACH);
  assert.equal(e.missed, false);
});

test('one slide of the width control is one act to undo', () => {
  const e = createEditor(ground, OVAL);
  for (const w of [11.5, 11, 10.5]) e.setWidth(w);
  e.undo();
  assert.equal(e.design().width, 12);
  assert.equal(e.canUndo, false);
  e.setWidth(11);
  drag(e, [100, 25], [100, 28]);
  e.setWidth(10);
  e.undo();
  assert.equal(e.design().width, 11);
});

test('the width chosen before drawing is the width of the drawn track', () => {
  const e = createEditor(ground);
  e.setWidth(9);
  draw(e, loop());
  assert.equal(e.track.width, 9);
});

test('the points of a drawn track are far enough apart to be moved', () => {
  const start = createEditor(ground);
  draw(start, loop([[3, 0.15]]));
  const { points } = start.design();
  const fine = points.filter(([x, y]) => {
    const e = createEditor(ground, start.design()), away = Math.hypot(100 - x, 62 - y);
    drag(e, [x, y], [x + ((100 - x) / away) * 10, y + ((62 - y) / away) * 10]);
    return e.ready;
  });
  assert.ok(fine.length >= points.length * 0.7, `${fine.length} of ${points.length} can be moved 10 m inwards`);
});

test('after undo no point is chosen, so Remove takes none away', () => {
  const e = createEditor(ground, OVAL);
  drag(e, [100, 25], [100, 30]);
  e.undo();
  assert.equal(e.selected, null);
  assert.equal(e.canRemove, false);
});
