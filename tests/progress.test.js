import test from 'node:test';
import assert from 'node:assert/strict';
import { startProgress, followProgress } from '../src/sim/progress.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const track = buildTrack(firstTrack), n = track.centre.length;
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const move = (from, to, by, p = startProgress(track)) => {
  for (let i = from; i !== to; i += by) followProgress(p, track, track.centre[((i + by) % n + n) % n]);
  return p;
};

test('a car at the start has covered nothing', () => {
  assert.equal(followProgress(startProgress(track), track, track.start).distance, 0);
});

test('progress grows by the distance along the middle line', () => {
  near(move(0, 40, 1).distance, (40 / n) * track.length, 0.2);
});

test('it grows smoothly between two points of the line, not in jumps', () => {
  const p = startProgress(track), a = track.centre[0], b = track.centre[1];
  followProgress(p, track, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  near(p.distance, track.length / n / 2, 0.05);
});

test('it does not matter how far to the side the car drives', () => {
  const p = startProgress(track);
  for (let i = 1; i <= 40; i++) followProgress(p, track, track.left[i]);
  near(p.distance, (40 / n) * track.length, 1.5);
});

test('crossing the start line forwards goes on counting into the next lap', () => {
  near(move(0, n + 10, 1).distance, track.length * (1 + 10 / n), 0.5);
});

test('driving backwards over the start line gives a negative distance, not almost a lap', () => {
  near(move(0, -10, -1).distance, (-10 / n) * track.length, 0.5);
});

test('driving forth and back again earns nothing', () => {
  const p = move(0, 30, 1);
  near(move(30, 0, -1, p).distance, 0, 0.01);
});

test('another stretch of the track that happens to be close does not count', () => {
  const p = startProgress(track);
  followProgress(p, track, track.centre[Math.floor(track.centre.length / 2)]);
  assert.ok(Math.abs(p.distance) < 20, `${p.distance} m`);
});
