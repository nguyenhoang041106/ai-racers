// Finds what would make a design impossible to drive.
import { segmentsCross } from './geometry.js';
import { buildTrack, designPoints } from './track.js';
import { wallGrid } from './walls.js';

export const LIMITS = {
  narrowest: 9, widest: 16, // metres
  shortest: 120,            // metres for one lap
  inside: 2,                // the least radius of the inner edge of a bend
  margin: 2,                // metres between the walls and the end of the ground
  fewest: 4, most: 200,     // points
};
const TEXTS = {
  short: `The track is too short. One lap needs at least ${LIMITS.shortest} m.`,
  outside: 'The track runs off the ground. Move it inwards.',
  tight: 'A bend is too tight. Move its points apart, or make the track narrower.',
  crossing: 'The track touches itself. Keep its stretches further apart.',
};
const APART = 8; // metres between two places that are marked

const gap = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const problem = (kind, places = []) => {
  const kept = [];
  for (const p of places) if (kept.every((k) => gap(k, p) >= APART)) kept.push({ x: p.x, y: p.y });
  return { kind, text: TEXTS[kind], places: kept };
};

/** The points of the middle line where the bend has a smaller radius than allowed. */
export function tightBends({ centre }, radius) {
  const n = centre.length;
  return centre.filter((q, i) => {
    const p = centre[(i - 1 + n) % n], r = centre[(i + 1) % n];
    const turn = Math.atan2(r.y - q.y, r.x - q.x) - Math.atan2(q.y - p.y, q.x - p.x);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > gap(q, r) / radius;
  });
}

export const leastRadius = (width) => width / 2 + LIMITS.inside;

function crossings({ walls }) {
  const n = walls.length / 2, places = [];
  const at = new Map(walls.map((w, i) => [w, i]));
  // Neighbours on the same edge share an end, which is no crossing.
  const joined = (i, j) => Math.floor(i / n) === Math.floor(j / n) && [1, n - 1].includes(Math.abs(i - j));
  const grid = wallGrid(walls);
  walls.forEach((a, i) => {
    const middle = { x: (a.ax + a.bx) / 2, y: (a.ay + a.by) / 2 };
    for (const b of grid.near(middle.x, middle.y, gap({ x: a.ax, y: a.ay }, middle))) {
      const j = at.get(b);
      if (j <= i || joined(i, j)) continue;
      if (segmentsCross(a.ax, a.ay, a.bx, a.by, b.ax, b.ay, b.bx, b.by)) places.push(middle);
    }
  });
  return places;
}

/** Whether there are enough points, far enough apart, to build anything from them. */
export function canBuild(points) {
  const spots = designPoints(points);
  const around = spots.reduce((sum, p, i) => sum + gap(p, spots[(i + 1) % spots.length]), 0);
  return spots.length >= LIMITS.fewest && around >= LIMITS.shortest / 4;
}

/**
 * @returns the built track (null if there is too little to build one), and the
 * problems: each with its kind, a text for the user and the places to mark
 */
export function checkTrack({ points, width }, ground) {
  if (!canBuild(points)) return { track: null, problems: [problem('short')] };

  const track = buildTrack({ points, width }), problems = [];
  if (track.length < LIMITS.shortest) problems.push(problem('short'));
  const { margin } = LIMITS;
  const out = [...track.left, ...track.right].filter((p) =>
    p.x < margin || p.y < margin || p.x > ground.width - margin || p.y > ground.height - margin);
  if (out.length) problems.push(problem('outside', out));
  const tight = tightBends(track, leastRadius(width));
  if (tight.length) problems.push(problem('tight', tight));
  // A bend that is too tight folds its own inner edge. That is not worth a second remark.
  const cross = crossings(track).filter((p) => tight.every((t) => gap(t, p) > 2 * width));
  if (cross.length) problems.push(problem('crossing', cross));
  return { track, problems };
}
