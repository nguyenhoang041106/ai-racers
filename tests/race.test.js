import test from 'node:test';
import assert from 'node:assert/strict';
import { createRacer, stepRacer } from '../src/sim/race.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const track = buildTrack(firstTrack);
const DT = 1 / 60;
const still = () => ({ throttle: 0, steer: 0 });

test('a racer starts at the start of the track with fresh readings', () => {
  const r = createRacer(track, still);
  assert.deepEqual([r.car.x, r.car.y], [track.start.x, track.start.y]);
  assert.equal(r.readings.length, 5);
  assert.ok(Math.abs(r.readings[0].distance - firstTrack.width / 2) < 1, 'the left wall is half a width away');
});

test('the driver is asked every step and sees the readings and the speed', () => {
  const seen = [];
  const r = createRacer(track, (view) => { seen.push(view); return { throttle: 1, steer: 0 }; });
  stepRacer(r, track, DT);
  stepRacer(r, track, DT);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].speed, 0);
  assert.ok(seen[1].speed > 0);
  assert.equal(seen[0].readings.length, 5);
});

test('after a step the readings belong to the place where the car is now', () => {
  const r = createRacer(track, () => ({ throttle: 1, steer: 0 }));
  const before = r.readings[2].distance;
  for (let i = 0; i < 60; i++) stepRacer(r, track, DT);
  assert.ok(r.readings[2].distance < before || !r.readings[2].hit);
  assert.ok(r.car.speed > 5);
});

test('a car driven flat out without steering ends in a wall and stays there', () => {
  const r = createRacer(track, () => ({ throttle: 1, steer: 0 }));
  let steps = 0;
  while (!r.car.crashed && steps < 60 * 30) { stepRacer(r, track, DT); steps++; }
  assert.equal(r.car.crashed, true);
  const { x, y } = r.car;
  for (let i = 0; i < 60; i++) stepRacer(r, track, DT);
  assert.deepEqual([r.car.x, r.car.y], [x, y]);
});

// A rule of thumb in place of a brain. It shows that the readings alone are
// enough to get round, which is what a brain will have to work with.
const byRule = ({ readings, speed }) => {
  const [l, fl, f, fr, r] = readings.map((s) => s.distance);
  const steer = (fr - fl) / 12 + (r - l) / 25;
  return { steer, throttle: speed < Math.min(24, 5 + f * 0.33) ? 1 : -0.6 };
};

test('a simple rule using only the sensors drives a whole lap without a crash', () => {
  const r = createRacer(track, byRule);
  const half = track.centre[Math.floor(track.centre.length / 2)];
  let passedHalf = false, home = 0;
  for (let i = 1; i < 60 * 120 && !home && !r.car.crashed; i++) {
    stepRacer(r, track, DT);
    if (Math.hypot(r.car.x - half.x, r.car.y - half.y) < 8) passedHalf = true;
    if (passedHalf && Math.hypot(r.car.x - track.start.x, r.car.y - track.start.y) < 6) home = i / 60;
  }
  assert.equal(r.car.crashed, false, `crashed at ${r.car.x.toFixed()},${r.car.y.toFixed()}`);
  assert.ok(home > 0, 'never came home');
});
