import { segmentsCross } from './geometry.js';
import { CAR, carCorners } from './car.js';

const REACH = Math.hypot(CAR.length, CAR.width) / 2;

const inside = (car, x, y) => {
  const c = Math.cos(car.heading), s = Math.sin(car.heading), dx = x - car.x, dy = y - car.y;
  return Math.abs(dx * c + dy * s) <= CAR.length / 2 && Math.abs(dy * c - dx * s) <= CAR.width / 2;
};

/** Whether any part of the car's body touches a wall. `grid` comes from wallGrid. */
export function hitsWall(car, grid) {
  let corners = null;
  for (const { ax, ay, bx, by } of grid.near(car.x, car.y, REACH)) {
    // Some of them are still too far away: leave those out before the exact test.
    if (Math.min(ax, bx) > car.x + REACH || Math.max(ax, bx) < car.x - REACH
      || Math.min(ay, by) > car.y + REACH || Math.max(ay, by) < car.y - REACH) continue;
    if (inside(car, ax, ay)) return true;
    corners ??= carCorners(car);
    for (let i = 0; i < 4; i++) {
      const p = corners[i], q = corners[(i + 1) % 4];
      if (segmentsCross(p.x, p.y, q.x, q.y, ax, ay, bx, by)) return true;
    }
  }
  return false;
}
