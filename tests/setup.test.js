import test from 'node:test';
import assert from 'node:assert/strict';
import { needsNewBrains, readSetup, sensorsOf, SETTINGS, sizesOf, USUAL } from '../src/learn/setup.js';
import { SENSORS } from '../src/sim/race.js';

test('the usual setup is the one that was measured', () => {
  assert.deepEqual(USUAL, { count: 60, change: 0.2, strength: 0.4, sensors: 5, range: 60, cells: 6 });
  assert.deepEqual(sizesOf(USUAL), [6, 6, 2]);
  assert.deepEqual(sensorsOf(USUAL), SENSORS);
});

test('a brain has an input for each sensor and one for the speed', () => {
  assert.deepEqual(sizesOf({ ...USUAL, sensors: 9, cells: 3 }), [10, 3, 2]);
});

test('any number of sensors looks from left to right, one of them straight ahead', () => {
  for (const sensors of [3, 5, 7, 9]) {
    const { angles, range } = sensorsOf({ ...USUAL, sensors, range: 40 });
    assert.equal(angles.length, sensors);
    assert.equal(range, 40);
    assert.equal(angles[(sensors - 1) / 2], 0);
    assert.equal(angles[0], -Math.PI / 2);
    assert.equal(angles.at(-1), Math.PI / 2);
  }
});

test('sensors, range and cells need new brains, the rest does not', () => {
  const changed = (key) => needsNewBrains(USUAL, { ...USUAL, [key]: SETTINGS[key].high });
  assert.deepEqual(Object.keys(SETTINGS).filter(changed), ['sensors', 'range', 'cells']);
  assert.equal(needsNewBrains(USUAL, { ...USUAL }), false);
});

test('a setup is accepted from end to end of every setting', () => {
  for (const end of ['low', 'high']) {
    const setup = Object.fromEntries(Object.entries(SETTINGS).map(([key, s]) => [key, s[end]]));
    assert.deepEqual(readSetup(setup), setup);
  }
});

test('nothing at all means the usual setup, as for cars kept by an earlier version', () => {
  assert.deepEqual(readSetup(undefined), USUAL);
});

test('a setup with anything missing, beyond its limits or of the wrong kind is refused', () => {
  for (const [key, { low, high }] of Object.entries(SETTINGS)) {
    for (const bad of [undefined, null, 'x', String(low), NaN, low / 2 - 1, high + 1]) {
      assert.equal(readSetup({ ...USUAL, [key]: bad }), null, `${key}: ${bad}`);
    }
  }
  for (const bad of [{ count: 60.5 }, { sensors: 4 }, { sensors: 5.5 }, { cells: 6.5 }]) assert.equal(readSetup({ ...USUAL, ...bad }), null);
  for (const bad of [null, 5, 'usual', []]) assert.equal(readSetup(bad), null);
});

test('only the settings themselves are taken over', () => {
  assert.deepEqual(readSetup({ ...USUAL, more: 1 }), USUAL);
});
