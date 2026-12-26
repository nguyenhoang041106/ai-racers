import test from 'node:test';
import assert from 'node:assert/strict';
import { sensorAngles, sense } from '../src/sim/sensors.js';
import { wallGrid } from '../src/sim/walls.js';
import { createCar } from '../src/sim/car.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const ROOM = wallGrid([ // 40 wide, 20 high, the car stands 10 m from its right wall
  { ax: -30, ay: -8, bx: 10, by: -8 }, { ax: 10, ay: -8, bx: 10, by: 12 },
  { ax: 10, ay: 12, bx: -30, by: 12 }, { ax: -30, ay: 12, bx: -30, by: -8 },
]);
const car = createCar({ x: 0, y: 0, heading: 0 });

test('five sensors spread evenly from full left to full right', () => {
  const a = sensorAngles(5, Math.PI);
  [-90, -45, 0, 45, 90].forEach((d, i) => near(a[i], (d * Math.PI) / 180));
});

test('a single sensor looks straight ahead', () => {
  assert.deepEqual(sensorAngles(1, Math.PI), [0]);
});

test('each sensor reads the distance to the nearest wall in its direction', () => {
  const r = sense(car, ROOM, sensorAngles(5, Math.PI), 100).map((s) => s.distance);
  near(r[0], 8);
  near(r[1], 8 * Math.SQRT2);
  near(r[2], 10);
  near(r[3], 10 * Math.SQRT2);
  near(r[4], 12);
});

test('the sensors turn with the car', () => {
  const [ahead] = sense({ ...car, heading: Math.PI / 2 }, ROOM, [0], 100);
  near(ahead.distance, 12);
});

test('of two walls in a row the nearer one counts, in whatever order they are listed', () => {
  const near5 = { ax: 5, ay: -1, bx: 5, by: 1 }, far = { ax: 9, ay: -1, bx: 9, by: 1 };
  near(sense(car, wallGrid([near5, far]), [0], 100)[0].distance, 5);
  near(sense(car, wallGrid([far, near5]), [0], 100)[0].distance, 5);
});

test('a wall beyond the range is not seen and the reading is the range', () => {
  const [s] = sense(car, ROOM, [0], 6);
  assert.equal(s.distance, 6);
  assert.equal(s.hit, false);
  near(s.x, 6);
});

test('a reading tells where its ray ends', () => {
  const [s] = sense(car, ROOM, [-Math.PI / 2], 100);
  assert.equal(s.hit, true);
  near(s.x, 0);
  near(s.y, -8);
});
