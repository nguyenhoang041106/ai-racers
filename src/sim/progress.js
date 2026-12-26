// How far a car has come along the track. Driving past the start line goes on
// counting: one lap is track.length metres. Going backwards counts down.

const LOOK = 6; // points of the middle line to search each way from the last one

export const startProgress = () => ({ at: 0, distance: 0 });

/** Brings the progress up to the place of the car. To be called every step. */
export function followProgress(progress, track, { x, y }) {
  const { centre, length } = track, n = centre.length, step = length / n;
  const away = (i) => { const p = centre[((i % n) + n) % n]; return (p.x - x) ** 2 + (p.y - y) ** 2; };
  // Only near the last place, so that a piece of track next door never counts.
  let best = progress.at;
  for (let i = progress.at - LOOK; i <= progress.at + LOOK; i++) if (away(i) < away(best)) best = i;
  progress.at = best;
  // Between two points: how far the car stands along the direction of the track.
  const a = centre[(((best - 1) % n) + n) % n], p = centre[((best % n) + n) % n], b = centre[(((best + 1) % n) + n) % n];
  const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty);
  const along = ((x - p.x) * tx + (y - p.y) * ty) / l;
  progress.distance = best * step + Math.max(-step, Math.min(step, along));
  return progress;
}
