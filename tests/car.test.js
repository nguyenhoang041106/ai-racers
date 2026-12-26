import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR, createCar, moveCar, carCorners } from '../src/sim/car.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const DT = 1 / 60;
const drive = (car, controls, seconds) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) moveCar(car, controls, DT);
  return car;
};
const at = (speed, heading = 0) => Object.assign(createCar({ x: 0, y: 0, heading }), { speed });
const FULL = { throttle: 1, steer: 0 }, BRAKE = { throttle: -1, steer: 0 }, COAST = { throttle: 0, steer: 0 };

test('a new car stands still at its start, pointing the given way', () => {
  const car = createCar({ x: 3, y: 4, heading: 1 });
  assert.deepEqual([car.x, car.y, car.heading, car.speed, car.crashed], [3, 4, 1, 0, false]);
});

test('without controls a standing car stays where it is', () => {
  const car = drive(at(0), COAST, 5);
  assert.deepEqual([car.x, car.y, car.speed], [0, 0, 0]);
});

test('the throttle moves the car the way it points', () => {
  const car = drive(at(0, Math.PI / 2), FULL, 2);
  near(car.x, 0, 1e-6);
  assert.ok(car.y > 5, `went only ${car.y} m`);
});

test('at full throttle the car settles at its top speed', () => {
  const car = drive(at(0), FULL, 60);
  near(car.speed, CAR.topSpeed, 0.05);
});

test('it gains speed more slowly the faster it goes', () => {
  const slow = drive(at(0), FULL, 1).speed;
  const fast = drive(at(20), FULL, 1).speed - 20;
  assert.ok(fast < slow / 2, `gained ${fast} at 20 m/s and ${slow} from rest`);
});

test('a coasting car rolls to a full stop', () => {
  const car = drive(at(10), COAST, 60);
  assert.equal(car.speed, 0);
});

test('braking stops the car much sooner than coasting', () => {
  const braked = drive(at(20), BRAKE, 1), coasted = drive(at(20), COAST, 1);
  assert.ok(braked.speed < coasted.speed - 8, `${braked.speed} against ${coasted.speed}`);
});

test('one braking step never throws the car into reverse', () => {
  const car = at(0.01);
  moveCar(car, BRAKE, DT);
  assert.equal(car.speed, 0);
});

test('holding the brake at a standstill reverses, up to a low limit', () => {
  const car = drive(at(0), BRAKE, 30);
  near(car.speed, -CAR.reverseSpeed, 1e-9);
  assert.ok(car.x < 0);
});

test('steering to the right turns the heading clockwise on the screen', () => {
  const car = drive(at(8), { throttle: 0.3, steer: 1 }, 0.5);
  assert.ok(car.heading > 0.1);
  assert.ok(car.y > 0, 'y grows downwards, so right of "east" is down');
});

test('left and right steering mirror each other', () => {
  const right = drive(at(8), { throttle: 0.5, steer: 0.7 }, 2), left = drive(at(8), { throttle: 0.5, steer: -0.7 }, 2);
  near(right.x, left.x);
  near(right.y, -left.y);
});

test('a standing car does not turn on the spot', () => {
  assert.equal(drive(at(0), { throttle: 0, steer: 1 }, 2).heading, 0);
});

test('in reverse the same steering turns the heading the other way', () => {
  const car = drive(at(-3), { throttle: -1, steer: 1 }, 1);
  assert.ok(car.heading < 0);
});

test('the wheels need a moment to turn and come back when released', () => {
  const car = at(5);
  moveCar(car, { throttle: 0, steer: 1 }, DT);
  assert.ok(car.steer > 0 && car.steer < CAR.maxSteer / 2);
  drive(car, { throttle: 0, steer: 1 }, 1);
  near(car.steer, CAR.maxSteer);
  drive(car, COAST, 1);
  near(car.steer, 0);
});

test('at low speed the car follows the circle its wheels point along', () => {
  const car = at(3);
  car.steer = CAR.maxSteer;
  moveCar(car, { throttle: 0, steer: 1 }, DT);
  near(car.heading, (car.speed / CAR.wheelbase) * Math.tan(CAR.maxSteer) * DT, 1e-9);
});

test('at high speed the tyres limit the turn, so a fast car runs wide', () => {
  const car = at(28);
  car.steer = CAR.maxSteer;
  moveCar(car, { throttle: 0, steer: 1 }, DT);
  near(car.heading * car.speed / DT, CAR.grip, 1e-6);
});

test('controls beyond full are treated as full', () => {
  const wild = drive(at(5), { throttle: 9, steer: 9 }, 1), full = drive(at(5), { throttle: 1, steer: 1 }, 1);
  assert.deepEqual(wild, full);
});

test('the result hardly depends on the length of a step', () => {
  const a = at(5), b = at(5), c = { throttle: 0.6, steer: 0.3 };
  for (let i = 0; i < 120; i++) moveCar(a, c, 1 / 60);
  for (let i = 0; i < 480; i++) moveCar(b, c, 1 / 240);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.5, `${Math.hypot(a.x - b.x, a.y - b.y)} m apart`);
});

test('a crashed car no longer moves', () => {
  const car = at(20);
  car.crashed = true;
  drive(car, FULL, 1);
  assert.deepEqual([car.x, car.y], [0, 0]);
});

test('the four corners lie around the middle and turn with the car', () => {
  const c = carCorners(createCar({ x: 10, y: 20, heading: Math.PI / 2 }));
  assert.equal(c.length, 4);
  const xs = c.map((p) => p.x), ys = c.map((p) => p.y);
  near(Math.max(...xs) - Math.min(...xs), CAR.width);
  near(Math.max(...ys) - Math.min(...ys), CAR.length);
  near(c.reduce((s, p) => s + p.x, 0) / 4, 10);
  near(c.reduce((s, p) => s + p.y, 0) / 4, 20);
});
