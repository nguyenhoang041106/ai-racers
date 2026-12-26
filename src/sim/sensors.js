import { raySegment } from './geometry.js';

/** Directions for `count` sensors, spread evenly over `spread` radians, left to right. */
export function sensorAngles(count, spread) {
  if (count === 1) return [0];
  return Array.from({ length: count }, (_, i) => spread * (i / (count - 1) - 0.5));
}

/**
 * Fires one ray from the middle of the car in each direction.
 * @returns for each: distance to the nearest wall (at most `range`), whether
 * there was one within range, and the point where the ray ends
 */
export function sense(car, walls, angles, range) {
  return angles.map((angle) => {
    const dx = Math.cos(car.heading + angle), dy = Math.sin(car.heading + angle);
    let distance = Infinity;
    for (const wall of walls) distance = Math.min(distance, raySegment(car.x, car.y, dx, dy, wall));
    const hit = distance <= range;
    if (!hit) distance = range;
    return { angle, distance, hit, x: car.x + dx * distance, y: car.y + dy * distance };
  });
}
