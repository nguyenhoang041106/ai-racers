// Turns a design (points to drive through and a width) into a track: a closed
// middle line in even steps, an edge on each side, and the walls along them.

import { wallGrid } from './walls.js';

const STEP = 2; // metres between two points of the middle line, about
const FINE = 40; // samples between two design points before evening out
const SOFTEN = 6; // passes that round off the sharpest part of each bend

const TOGETHER = 1; // metres; points closer than this count as one

const gap = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** A smooth closed curve through all points (centripetal Catmull-Rom, which makes no loops). */
function smooth(points) {
  const n = points.length, out = [];
  const mix = (a, b, ta, tb, t) => ({
    x: ((tb - t) * a.x + (t - ta) * b.x) / (tb - ta),
    y: ((tb - t) * a.y + (t - ta) * b.y) / (tb - ta),
  });
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    const t0 = 0, t1 = t0 + Math.sqrt(gap(p0, p1)), t2 = t1 + Math.sqrt(gap(p1, p2)), t3 = t2 + Math.sqrt(gap(p2, p3));
    for (let k = 0; k < FINE; k++) {
      const t = t1 + ((t2 - t1) * k) / FINE;
      const a1 = mix(p0, p1, t0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t);
      out.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  return out;
}

/** The same closed curve with its points at equal distances along it. */
export function even(curve) {
  const at = [0];
  curve.forEach((p, i) => at.push(at[i] + gap(p, curve[(i + 1) % curve.length])));
  const length = at.at(-1), count = Math.round(length / STEP);
  const line = [];
  for (let k = 0, i = 0; k < count; k++) {
    const d = (k * length) / count;
    while (at[i + 1] <= d) i++;
    const a = curve[i], b = curve[(i + 1) % curve.length], share = (d - at[i]) / (at[i + 1] - at[i]);
    line.push({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  }
  return { line, length };
}

/** Moves each point towards its neighbours, which takes the peaks out of the bends. */
export function soften(line) {
  const n = line.length;
  return line.map((p, i) => {
    const a = line[(i - 1 + n) % n], b = line[(i + 1) % n];
    return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
  });
}

const wallsAlong = (edge) => edge.map((a, i) => {
  const b = edge[(i + 1) % edge.length];
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
});

/** The points of a design as { x, y }, without those that lie on top of the one before. */
export function designPoints(points) {
  const out = [];
  for (const [x, y] of points) if (!out.length || gap(out.at(-1), { x, y }) >= TOGETHER) out.push({ x, y });
  while (out.length > 1 && gap(out[0], out.at(-1)) < TOGETHER) out.pop();
  return out;
}

export function buildTrack({ points, width }) {
  let { line } = even(smooth(designPoints(points)));
  for (let i = 0; i < SOFTEN; i++) line = soften(line);
  const { line: centre, length } = even(line);
  const n = centre.length;
  const headings = centre.map((_, i) => {
    const before = centre[(i - 1 + n) % n], after = centre[(i + 1) % n];
    return Math.atan2(after.y - before.y, after.x - before.x);
  });
  const edge = (offset) => centre.map((p, i) => ({
    x: p.x - Math.sin(headings[i]) * offset,
    y: p.y + Math.cos(headings[i]) * offset,
  }));
  const left = edge(-width / 2), right = edge(width / 2);
  const walls = [...wallsAlong(left), ...wallsAlong(right)];
  return {
    width, length, centre, left, right, walls, grid: wallGrid(walls),
    start: { ...centre[0], heading: headings[0] },
  };
}
