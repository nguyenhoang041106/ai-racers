// Lines and rays. A wall is a straight piece { ax, ay, bx, by }.

/**
 * How far along a ray a wall is met, or Infinity when it is missed.
 * (dx, dy) must have length 1. The ends of the wall belong to it, so a ray
 * cannot slip through the point where two walls join.
 */
export function raySegment(ox, oy, dx, dy, wall) {
  const ex = wall.bx - wall.ax, ey = wall.by - wall.ay;
  const cross = dx * ey - dy * ex;
  if (cross === 0) return Infinity;
  const wx = wall.ax - ox, wy = wall.ay - oy;
  const along = (wx * ey - wy * ex) / cross;
  const share = (wx * dy - wy * dx) / cross;
  return along >= 0 && share >= 0 && share <= 1 ? along : Infinity;
}

const side = (ax, ay, bx, by, px, py) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
const inBox = (ax, ay, bx, by, px, py) =>
  px >= Math.min(ax, bx) && px <= Math.max(ax, bx) && py >= Math.min(ay, by) && py <= Math.max(ay, by);

/** Whether segment a-b and segment c-d share a point. Touching counts. */
export function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const c = side(ax, ay, bx, by, cx, cy), d = side(ax, ay, bx, by, dx, dy);
  const a = side(cx, cy, dx, dy, ax, ay), b = side(cx, cy, dx, dy, bx, by);
  if (c * d < 0 && a * b < 0) return true;
  return (c === 0 && inBox(ax, ay, bx, by, cx, cy)) || (d === 0 && inBox(ax, ay, bx, by, dx, dy))
    || (a === 0 && inBox(cx, cy, dx, dy, ax, ay)) || (b === 0 && inBox(cx, cy, dx, dy, bx, by));
}
