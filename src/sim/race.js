// Puts a driver into a car. A driver is any function from what it can see,
// { readings, speed }, to { throttle, steer }: the keyboard is one, a brain another.
import { createCar, moveCar } from './car.js';
import { hitsWall } from './collision.js';
import { sense, sensorAngles } from './sensors.js';

export const SENSORS = { angles: sensorAngles(5, Math.PI), range: 60 };

export function createRacer(track, driver, sensors = SENSORS) {
  const car = createCar(track.start);
  return { car, driver, sensors, readings: sense(car, track.grid, sensors.angles, sensors.range) };
}

/** One step of the simulation for one car: look, decide, move, check the walls. */
export function stepRacer(racer, track, dt) {
  const { car, sensors } = racer;
  if (car.crashed) return;
  moveCar(car, racer.driver({ readings: racer.readings, speed: car.speed }), dt);
  if (hitsWall(car, track.grid)) { car.crashed = true; car.speed = 0; }
  racer.readings = sense(car, track.grid, sensors.angles, sensors.range);
}
