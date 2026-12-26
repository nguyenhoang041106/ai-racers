// Sorts the walls into a grid of squares, so that a ray or a car looks only at
// the walls close to it. With a whole pack of cars that makes the difference
// between slow and fast training.
import { raySegment } from './geometry.js';

const CELL = 5;      // metres
const MARGIN = 1e-6; // a wall on the edge of a square counts for both sides

export function wallGrid(walls) {
  const xs = walls.flatMap((w) => [w.ax, w.bx]), ys = walls.flatMap((w) => [w.ay, w.by]);
  const left = xs.length ? Math.min(...xs) - CELL : 0, top = ys.length ? Math.min(...ys) - CELL : 0;
  const columns = xs.length ? Math.ceil((Math.max(...xs) + CELL - left) / CELL) : 0;
  const rows = ys.length ? Math.ceil((Math.max(...ys) + CELL - top) / CELL) : 0;
  const column = (x) => Math.floor((x - left) / CELL), row = (y) => Math.floor((y - top) / CELL);
  const cells = Array.from({ length: columns * rows }, () => []);
  for (const w of walls) {
    for (let r = row(Math.min(w.ay, w.by) - MARGIN); r <= row(Math.max(w.ay, w.by) + MARGIN); r++) {
      for (let c = column(Math.min(w.ax, w.bx) - MARGIN); c <= column(Math.max(w.ax, w.bx) + MARGIN); c++) cells[r * columns + c].push(w);
    }
  }

  /** The distance to the first wall along a ray, or Infinity if none lies within range. */
  function ray(x, y, dx, dy, range) {
    let c = column(x), r = row(y), best = Infinity;
    const stepC = Math.sign(dx), stepR = Math.sign(dy);
    // How far along the ray the next column and the next row begin.
    let nextC = dx ? (left + (c + (dx > 0)) * CELL - x) / dx : Infinity;
    let nextR = dy ? (top + (r + (dy > 0)) * CELL - y) / dy : Infinity;
    const wideC = dx ? CELL / Math.abs(dx) : Infinity, wideR = dy ? CELL / Math.abs(dy) : Infinity;
    for (let from = 0; from <= range;) {
      if (c >= 0 && c < columns && r >= 0 && r < rows) {
        for (const w of cells[r * columns + c]) {
          const d = raySegment(x, y, dx, dy, w);
          if (d < best) best = d;
        }
      }
      const to = Math.min(nextC, nextR);
      if (best <= to) break; // nothing further along can be nearer
      from = to;
      if (nextC < nextR) { c += stepC; nextC += wideC; } else { r += stepR; nextR += wideR; }
    }
    return best <= range ? best : Infinity;
  }

  /** All walls that come within `reach` of a place, and some that are a little further. */
  function near(x, y, reach) {
    const found = new Set();
    for (let r = Math.max(0, row(y - reach)); r <= Math.min(rows - 1, row(y + reach)); r++) {
      for (let c = Math.max(0, column(x - reach)); c <= Math.min(columns - 1, column(x + reach)); c++) {
        for (const w of cells[r * columns + c]) found.add(w);
      }
    }
    return found;
  }

  return { ray, near };
}
