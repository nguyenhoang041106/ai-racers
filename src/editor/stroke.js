// Turns a line drawn by hand into the points of a track.
import { buildTrack, even, soften } from '../sim/track.js';
import { LIMITS, leastRadius, tightBends } from '../sim/check-track.js';

const SPACING = 22;    // metres between two points of the track, about
const LEAST_DRAWN = 60; // metres; anything shorter was a click or a slip
const MOST_PASSES = 300, PASSES = 4; // softening goes on, a few passes at a time, until every bend can be driven

export const rounded = (v) => Math.round(v * 10) / 10;

/**
 * A hand rarely ends exactly where it began: it runs on past the beginning, or
 * crosses it. Cuts both ends off at the pair of places where they are closest.
 */
function trim(path) {
  const n = path.length, part = Math.floor(n * 0.2);
  const run = [0];
  for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
  let least = Infinity, from = 0, to = n - 1;
  for (let i = 0; i <= part; i++) {
    for (let j = n - 1; j >= n - 1 - part; j--) {
      // Rather a small gap than a long piece of the drawing gone.
      const cost = Math.hypot(path[i].x - path[j].x, path[i].y - path[j].y) + 0.2 * (run[i] + run[n - 1] - run[j]);
      if (cost < least) [least, from, to] = [cost, i, j];
    }
  }
  return path.slice(from, to + 1);
}

/** @returns points like those of a design, or null if the stroke is too short for a track */
export function pointsFromStroke(stroke, width, ground) {
  const path = stroke.filter((p, i) => !i || p.x !== stroke[i - 1].x || p.y !== stroke[i - 1].y);
  let drawn = 0;
  for (let i = 1; i < path.length; i++) drawn += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  if (drawn < LEAST_DRAWN) return null;

  const edge = width / 2 + LIMITS.margin + 1;
  const into = (v, size) => rounded(Math.min(size - edge, Math.max(edge, v)));
  let { line, length } = even(trim(path).map((p) => ({ x: into(p.x, ground.width), y: into(p.y, ground.height) })));
  const count = Math.max(LIMITS.fewest + 2, Math.min(LIMITS.most, Math.round(length / SPACING)));
  let points = null;
  for (let done = 0; done < MOST_PASSES; done += PASSES) {
    for (let i = 0; i < PASSES; i++) line = soften(line);
    points = Array.from({ length: count }, (_, i) => {
      const p = line[Math.floor((i * line.length) / count)];
      return [into(p.x, ground.width), into(p.y, ground.height)];
    });
    if (!tightBends(buildTrack({ points, width }), leastRadius(width)).length) break;
  }
  return points;
}
