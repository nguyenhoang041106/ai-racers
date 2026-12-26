// How the car moves. Metres, seconds and radians. The y axis points down, as
// on the screen, so a growing heading turns the car clockwise: to its right.
// Whoever drives gives { throttle, steer }, both from -1 to 1: a negative
// throttle brakes and, from a standstill, reverses; a positive steer goes right.

export const CAR = {
  length: 4.2,
  width: 2,
  wheelbase: 2.6,
  topSpeed: 30,        // m/s, 108 km/h
  reverseSpeed: 5,
  acceleration: 9,     // m/s2 at full throttle from rest
  braking: 16,
  rolling: 0.6,        // slows a rolling car at any speed
  maxSteer: 0.6,       // angle of the front wheels at full lock
  steerRate: 4,        // rad/s, how fast the wheels turn
  grip: 14,            // m/s2, the most the tyres can push the car sideways
};
// Air resistance grows with the square of the speed and uses up the whole
// engine at top speed.
const DRAG = (CAR.acceleration - CAR.rolling) / CAR.topSpeed ** 2;

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

export function createCar({ x, y, heading }) {
  return { x, y, heading, speed: 0, steer: 0, crashed: false };
}

function nextSpeed(speed, throttle, dt) {
  const slowing = (throttle * speed < 0 ? CAR.braking * Math.abs(throttle) : 0)
    + CAR.rolling + DRAG * speed * speed;
  if (throttle * speed < 0 || throttle === 0) {
    // Brakes and resistance can only stop the car, never push it back.
    return Math.sign(speed) * Math.max(0, Math.abs(speed) - slowing * dt);
  }
  const way = Math.sign(throttle);
  const pushed = Math.max(0, Math.abs(speed) + (CAR.acceleration * Math.abs(throttle) - slowing) * dt);
  return way * Math.min(pushed, way > 0 ? CAR.topSpeed : CAR.reverseSpeed);
}

/** Moves the car on by dt seconds. */
export function moveCar(car, controls, dt) {
  if (car.crashed) return;
  const throttle = clamp(controls.throttle, -1, 1);
  const wanted = clamp(controls.steer, -1, 1) * CAR.maxSteer;
  car.steer += clamp(wanted - car.steer, -CAR.steerRate * dt, CAR.steerRate * dt);
  car.speed = nextSpeed(car.speed, throttle, dt);
  if (car.speed === 0) { car.speed = 0; return; } // also turns -0 into 0

  // The car follows its front wheels, unless that needs more grip than there is.
  const most = CAR.grip / Math.abs(car.speed);
  const turn = clamp((car.speed / CAR.wheelbase) * Math.tan(car.steer), -most, most);
  const middle = car.heading + (turn * dt) / 2;
  car.x += Math.cos(middle) * car.speed * dt;
  car.y += Math.sin(middle) * car.speed * dt;
  car.heading += turn * dt;
}

/** The corners of the car's body, in order around it, starting front left. */
export function carCorners({ x, y, heading }) {
  const c = Math.cos(heading), s = Math.sin(heading);
  const l = CAR.length / 2, w = CAR.width / 2;
  return [[l, -w], [l, w], [-l, w], [-l, -w]].map(([a, b]) => ({ x: x + a * c - b * s, y: y + a * s + b * c }));
}
