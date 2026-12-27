import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTEST, createContest, tellResult } from '../src/sim/contest.js';
import { hitsWall } from '../src/sim/collision.js';
import { buildTrack } from '../src/sim/track.js';
import { LIMITS } from '../src/sim/check-track.js';
import { firstTrack } from '../src/data/first-track.js';
import { SENSORS } from '../src/sim/race.js';
import { sensorAngles } from '../src/sim/sensors.js';
import { brainDriver } from '../src/learn/brain.js';

const DT = 1 / 60;
const track = buildTrack(firstTrack);
const brain = (throttle, steer) => brainDriver({ sizes: [6, 2], weights: [...throttle, ...steer] }, SENSORS.range);
// Written by hand: drives towards the free side, and faster the more room there is ahead.
const SAFE = brain([0, 0, 4, 0, 0, -10, 1], [-2, -4, 0, 4, 2, 0, 0]);
const FASTER = brain([0, 0, 6, 0, 0, -10, 0], [-2, -4, 0, 4, 2, 0, 0]);
const FLAT_OUT = () => ({ throttle: 1, steer: 0 });
const PARKED = () => ({ throttle: 0, steer: 0 });
const BACKWARDS = () => ({ throttle: -1, steer: 0 });

const go = (c, until, most = 400) => {
  let n = 0;
  while (!until(c)) { assert.ok(n++ < most * 60, 'this never happens'); c.step(DT); }
  return c;
};
const over = (c) => c.you.state !== 'driving' && c.best.state !== 'driving';

test('nobody moves before the countdown is over, whatever they do', () => {
  const c = createContest(track, FLAT_OUT, FLAT_OUT);
  const { x, y } = c.you.racer.car, at = c.best.racer.car.x;
  assert.equal(c.wait, CONTEST.countdown);
  for (let i = 0; i < CONTEST.countdown * 60 - 1; i++) c.step(DT);
  assert.deepEqual([c.you.racer.car.x, c.you.racer.car.y, c.you.racer.car.speed], [x, y, 0]);
  assert.equal(c.best.racer.car.x, at);
  assert.equal(c.time, 0);
  assert.ok(c.wait > 0 && c.wait < 0.05);
  for (let i = 0; i < 10; i++) c.step(DT);
  assert.equal(c.wait, 0);
  assert.ok(c.you.racer.car.speed > 0 && c.best.racer.car.speed > 0);
});

test('the cars start side by side, level with each other', () => {
  const c = createContest(track, PARKED, PARKED), a = c.you.racer.car, b = c.best.racer.car;
  const dx = a.x - b.x, dy = a.y - b.y;
  assert.ok(Math.abs(dx * Math.cos(b.heading) + dy * Math.sin(b.heading)) < 1e-9, 'one is ahead');
  assert.ok(Math.hypot(dx, dy) > 2.2, 'they overlap');
  assert.equal(a.heading, b.heading);
  assert.deepEqual([b.x, b.y], [track.start.x, track.start.y], 'the brain starts where it trained');
});

test('there is room beside the best car on the narrowest track, also in a bend', () => {
  const ring = buildTrack({ width: LIMITS.narrowest, points: Array.from({ length: 12 }, (_, i) => [60 + 22 * Math.cos(i / 6 * Math.PI), 60 + 22 * Math.sin(i / 6 * Math.PI)]) });
  const other = buildTrack({ width: LIMITS.narrowest, points: Array.from({ length: 12 }, (_, i) => [60 + 22 * Math.cos(-i / 6 * Math.PI), 60 + 22 * Math.sin(-i / 6 * Math.PI)]) });
  for (const t of [ring, other]) assert.equal(hitsWall(createContest(t, PARKED, PARKED).you.racer.car, t.grid), false);
});

test('laps are counted and timed, and the race ends after the last', () => {
  const c = go(createContest(track, FASTER, SAFE), over);
  for (const car of [c.you, c.best]) {
    assert.equal(car.state, 'finished');
    assert.equal(car.laps.length, CONTEST.laps);
    assert.ok(car.laps.every((t) => t > 20 && t < 70), car.laps.join(', '));
    assert.ok(Math.abs(car.laps.reduce((a, b) => a + b) - car.time) < 1e-9, 'the laps do not add up to the time');
    assert.equal(car.metres, CONTEST.laps * track.length);
  }
  assert.ok(c.you.time < c.best.time);
  assert.ok(c.best.laps[0] > c.best.laps[1], 'the first lap begins at a standstill');
});

test('the first to finish wins, and this stays so when the other arrives', () => {
  const c = go(createContest(track, SAFE, FASTER), (r) => r.winner);
  assert.equal(c.winner, 'best');
  assert.equal(c.best.state, 'finished');
  assert.equal(c.you.state, 'driving');
  go(c, over);
  assert.equal(c.winner, 'best');
  assert.equal(go(createContest(track, FASTER, SAFE), (r) => r.winner).winner, 'you');
});

test('hitting the wall loses the race', () => {
  const c = go(createContest(track, FLAT_OUT, SAFE), (r) => r.you.state === 'crashed');
  assert.equal(c.winner, 'best');
  assert.equal(go(createContest(track, SAFE, FLAT_OUT), (r) => r.best.state === 'crashed').winner, 'you');
});

test('who won because the other crashed keeps the win after a crash of their own', () => {
  let late = 0;
  const thenCrash = (seen) => (late++ < 60 * 12 ? SAFE(seen) : FLAT_OUT());
  const c = go(createContest(track, thenCrash, FLAT_OUT), over);
  assert.equal(c.you.state, 'crashed');
  assert.equal(c.winner, 'you');
});

test('two cars that end in the same moment draw', () => {
  const twin = { ...track, start: track.start };
  const c = createContest(twin, PARKED, PARKED, { countdown: 0 });
  c.you.racer.car.x = c.best.racer.car.x = -500; // both far off the track: no wall is near
  c.you.racer.car.crashed = c.best.racer.car.crashed = true;
  c.step(DT);
  assert.equal(c.winner, 'draw');
});

test('the lead is in metres, for you if you are in front', () => {
  const c = createContest(track, FASTER, PARKED);
  go(c, (r) => r.time >= 5);
  assert.ok(c.lead() > 10, `${c.lead()} m`);
  assert.ok(Math.abs(c.lead() - c.you.metres) < 0.5);
});

test('driving backwards over the start line and back again is no lap', () => {
  let n = 0;
  const c = createContest(track, () => (n++ < 60 ? BACKWARDS() : FLAT_OUT()), PARKED, { countdown: 0 });
  go(c, (r) => r.time >= 1);
  assert.ok(c.you.metres < 0, `${c.you.metres} m`);
  go(c, (r) => r.you.metres > 5);
  assert.deepEqual(c.you.laps, []);
});

test('the result in words', () => {
  const tell = (c) => tellResult(c, track);
  assert.equal(tell(createContest(track, PARKED, PARKED)), '');
  const c = go(createContest(track, FASTER, SAFE), (r) => r.winner);
  const time = c.you.time.toFixed(1);
  assert.equal(tell(c), `You win: 3 laps in ${time} s.`);
  go(c, over);
  assert.equal(tell(c), `You win: 3 laps in ${time} s. The best car came ${(c.best.time - c.you.time).toFixed(1)} s later.`);
  const d = go(createContest(track, SAFE, FASTER), over);
  assert.equal(tell(d), `The best car wins: 3 laps in ${d.best.time.toFixed(1)} s. You came ${(d.you.time - d.best.time).toFixed(1)} s later.`);
  assert.match(tell(go(createContest(track, FLAT_OUT, SAFE), (r) => r.winner)), /^You hit the wall after \d+ m, so the best car wins\.$/);
  const e = go(createContest(track, SAFE, FLAT_OUT), (r) => r.winner);
  assert.match(tell(e), /^You win: the best car hit the wall after \d+ m\.$/);
  go(e, over);
  assert.match(tell(e), /^You win: the best car hit the wall after \d+ m\. Your 3 laps took \d+\.\d s\.$/);
  const f = createContest(track, PARKED, PARKED, { countdown: 0 });
  f.you.racer.car.crashed = f.best.racer.car.crashed = true;
  f.step(DT);
  assert.equal(tell(f), 'A draw.');
});

test('a finish beats a crash in the same moment', () => {
  const { time } = go(createContest(track, PARKED, FASTER), (r) => r.best.state === 'finished');
  const c = go(createContest(track, PARKED, FASTER), (r) => r.time >= time - DT * 1.5);
  assert.equal(c.winner, null);
  c.you.racer.car.crashed = true;
  c.step(DT);
  assert.deepEqual([c.you.state, c.best.state, c.winner], ['crashed', 'finished', 'best']);
});

test('the result in words, for the rarer endings', () => {
  const car = (state, time, metres = 1400) => ({ state, time, metres });
  const tell = (winner, you, best) => tellResult({ winner, laps: 3, you, best });
  assert.equal(tell('you', car('finished', 80), car('crashed', 85, 1200)), 'You win: 3 laps in 80.0 s.');
  assert.equal(tell('you', car('crashed', 60, 900), car('crashed', 10, 90)), 'You win: the best car hit the wall after 90 m.');
  assert.equal(tell('best', car('crashed', 20, 250.7), car('crashed', 85, 1200)), 'You hit the wall first, after 250 m, so the best car wins.');
  assert.equal(tell('best', car('crashed', 95, 1300), car('finished', 90)), 'The best car wins: 3 laps in 90.0 s. You hit the wall after 1300 m.');
  assert.equal(tell('best', car('crashed', 2, -3), car('driving', 5)), 'You hit the wall after 0 m, so the best car wins.');
});

test('the best car looks with its own sensors', () => {
  const sensors = { angles: sensorAngles(7, Math.PI), range: 40 };
  const c = createContest(track, PARKED, PARKED, { sensors });
  assert.equal(c.best.racer.readings.length, 7);
  assert.equal(c.best.racer.sensors.range, 40);
  let seen = null;
  go(createContest(track, PARKED, (sight) => { seen = sight; return PARKED(); }, { sensors, countdown: 0 }), (r) => r.time > 0);
  assert.equal(seen.readings.length, 7);
});
