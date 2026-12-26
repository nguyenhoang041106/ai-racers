/** Directions for `count` sensors, spread evenly over `spread` radians, left to right. */
export function sensorAngles(count, spread) {
  if (count === 1) return [0];
  return Array.from({ length: count }, (_, i) => spread * (i / (count - 1) - 0.5));
}

/**
 * Fires one ray from the middle of the car in each direction.
 * @param grid the walls, from wallGrid
 * @returns for each: distance to the nearest wall (at most `range`), whether
 * there was one within range, and the point where the ray ends
 */
export function sense(car, grid, angles, range) {
  return angles.map((angle) => {
    const dx = Math.cos(car.heading + angle), dy = Math.sin(car.heading + angle);
    const wall = grid.ray(car.x, car.y, dx, dy, range), hit = wall <= range;
    const distance = hit ? wall : range;
    return { angle, distance, hit, x: car.x + dx * distance, y: car.y + dy * distance };
  });
}
