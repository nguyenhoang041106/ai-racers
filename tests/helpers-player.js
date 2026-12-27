import { createContest } from '../src/sim/contest.js';
import { createKeyboard } from '../src/drivers/keyboard.js';

/**
 * The keys of somebody who drives a whole race at a steady speed, looking at
 * the track from above: for each step of the simulation a list of keys held.
 */
export function playedKeys(track, { speed: steady = 14, late = 12 } = {}) {
  const { centre } = track, n = centre.length, keys = [], thought = [];
  const target = new EventTarget(), held = new Set(), keyboard = createKeyboard(target);
  const press = (type, key) => target.dispatchEvent(Object.assign(new Event(type), { key }));
  const race = createContest(track, keyboard, () => ({ throttle: 0, steer: 0 }), { countdown: 0 });
  while (race.you.state === 'driving' && keys.length < 60 * 300) {
    const { x, y, heading, speed } = race.you.racer.car;
    const near = centre.reduce((a, p, i) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(centre[a].x - x, centre[a].y - y) ? i : a), 0);
    const aim = centre[(near + Math.round(3 + speed * 0.35)) % n];
    const turn = Math.atan2(aim.y - y, aim.x - x) - heading, off = Math.atan2(Math.sin(turn), Math.cos(turn));
    thought.push([...(speed < steady ? ['ArrowUp'] : []), ...(off > 0.12 ? ['ArrowRight'] : off < -0.12 ? ['ArrowLeft'] : [])]);
    const now = thought.length > late ? thought[thought.length - 1 - late] : [];
    for (const key of [...held]) if (!now.includes(key)) { held.delete(key); press('keyup', key); }
    for (const key of now) if (!held.has(key)) { held.add(key); press('keydown', key); }
    keys.push(now);
    race.step(1 / 60);
  }
  return { keys, race };
}

/** Holds these keys on the page, one step after the other. */
export function play(p, keys) {
  const held = new Set();
  for (const now of keys) {
    for (const key of [...held]) if (!now.includes(key)) { held.delete(key); p.up(key); }
    for (const key of now) if (!held.has(key)) { held.add(key); p.down(key); }
    p.tick(1000 / 60);
  }
}
