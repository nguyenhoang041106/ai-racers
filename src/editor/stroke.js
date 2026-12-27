// Turns a line drawn by hand into the points of a track.
import { buildTrack, even, soften } from '../sim/track.js';
import { LIMITS, leastRadius, tightBends } from '../sim/check-track.js';

const SPACING = 15;    // metres between two points of the track, about
const LEAST_DRAWN = 60; // metres; anything shorter was a click or a slip
const PASSES = [4, 8, 16, 32, 64, 128, 256]; // of softening, until every bend can be driven

export const rounded = (v) => Math.round(v * 10) / 10;

/** @returns points like those of a design, or null if the stroke is too short for a track */
export function pointsFromStroke(stroke, width, ground) {
  const path = stroke.filter((p, i) => !i || p.x !== stroke[i - 1].x || p.y !== stroke[i - 1].y);
  let drawn = 0;
  for (let i = 1; i < path.length; i++) drawn += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  if (drawn < LEAST_DRAWN) return null;

  const edge = width / 2 + LIMITS.margin + 1;
  const into = (v, size) => rounded(Math.min(size - edge, Math.max(edge, v)));
  let { line, length } = even(path.map((p) => ({ x: into(p.x, ground.width), y: into(p.y, ground.height) })));
  const count = Math.max(LIMITS.fewest + 2, Math.min(LIMITS.most, Math.round(length / SPACING)));
  let points = null, done = 0;
  for (const passes of PASSES) {
    for (; done < passes; done++) line = soften(line);
    points = Array.from({ length: count }, (_, i) => {
      const p = line[Math.floor((i * line.length) / count)];
      return [into(p.x, ground.width), into(p.y, ground.height)];
    });
    if (!tightBends(buildTrack({ points, width }), leastRadius(width)).length) break;
  }
  return points;
}
