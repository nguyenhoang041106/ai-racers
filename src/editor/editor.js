// Drawing and changing a track, without anything of the page. All places are
// in metres on the ground.
import { checkTrack, LIMITS } from '../sim/check-track.js';
import { firstTrack } from '../data/first-track.js';
import { pointsFromStroke, rounded } from './stroke.js';

const gap = (p, x, y) => Math.hypot(p[0] - x, p[1] - y);

/** @param design the track to change; without one the user draws a new one */
export function createEditor(ground, design = { width: firstTrack.width, points: [] }) {
  let { width } = design, points = design.points.map((p) => [...p]);
  let selected = null, stroke = null, held = null;
  let checked = null, missed = false, sliding = false;
  const past = [];

  const check = () => { checked = points.length ? checkTrack({ points, width }, ground) : { track: null, problems: [] }; };
  const snapshot = () => ({ width, points: points.map((p) => [...p]) });
  /** Carries out one act that undo takes back as a whole. */
  function act(change) {
    sliding = false;
    past.push(snapshot());
    change();
    check();
  }
  const inside = (x, y) => [
    rounded(Math.min(ground.width, Math.max(0, x))),
    rounded(Math.min(ground.height, Math.max(0, y))),
  ];

  /** Where in the order a new point at this place of the middle line belongs. */
  function orderOf(index) {
    const { centre } = checked.track;
    const nearest = ([x, y]) => centre.reduce((best, p, i) =>
      (Math.hypot(p.x - x, p.y - y) < Math.hypot(centre[best].x - x, centre[best].y - y) ? i : best), 0);
    const after = points.findIndex((p, i) => i > 0 && nearest(p) > index);
    return after < 0 ? points.length : after;
  }

  check();
  return {
    get empty() { return !points.length; },
    get points() { return points; },
    get width() { return width; },
    get selected() { return selected; },
    get stroke() { return stroke; },
    get track() { return checked.track; },
    get problems() { return checked.problems; },
    get ready() { return Boolean(checked.track) && !checked.problems.length; },
    /** Whether the last stroke was too short to make a track. */
    get missed() { return missed; },
    get canUndo() { return past.length > 0; },
    get canRemove() { return selected !== null && points.length > LIMITS.fewest; },
    design: snapshot,

    /** @param reach how far from a point still counts as on it */
    press(x, y, reach) {
      missed = sliding = false;
      if (!points.length) { stroke = [{ x, y }]; return; }
      const near = points.reduce((best, p, i) => (gap(p, x, y) < gap(points[best], x, y) ? i : best), 0);
      selected = gap(points[near], x, y) <= reach ? near : null;
      const before = snapshot();
      if (selected === null && checked.track) {
        const { centre } = checked.track;
        const away = (i) => Math.hypot(centre[i].x - x, centre[i].y - y);
        const at = centre.reduce((best, _, i) => (away(i) < away(best) ? i : best), 0);
        if (away(at) <= Math.max(reach, width / 2) && points.length < LIMITS.most) {
          selected = orderOf(at);
          points.splice(selected, 0, [rounded(centre[at].x), rounded(centre[at].y)]);
          check();
        }
      }
      if (selected === null) return;
      const [px, py] = points[selected];
      held = { before, dx: px - x, dy: py - y };
    },
    move(x, y) {
      if (stroke) { stroke.push({ x, y }); return; }
      if (!held) return;
      const to = inside(x + held.dx, y + held.dy), from = points[selected];
      if (to[0] === from[0] && to[1] === from[1]) return;
      points[selected] = to;
      check();
    },
    release() {
      if (stroke) {
        const drawn = pointsFromStroke(stroke, width, ground);
        stroke = null;
        missed = !drawn;
        if (drawn) act(() => { points = drawn; });
      }
      if (held && JSON.stringify(held.before) !== JSON.stringify(snapshot())) past.push(held.before);
      held = null;
    },
    remove() {
      if (!this.canRemove) return;
      act(() => { points.splice(selected, 1); selected = null; });
    },
    startHere() {
      if (!selected) return;
      act(() => { points = [...points.slice(selected), ...points.slice(0, selected)]; selected = 0; });
    },
    reverse() { act(() => { points = [points[0], ...points.slice(1).reverse()]; selected = null; }); },
    /** Several changes in a row, as when a slider moves, are one act. */
    setWidth(to) {
      if (to === width) return;
      if (sliding) { width = to; check(); } else act(() => { width = to; });
      sliding = true;
    },
    clear() { act(() => { points = []; selected = null; }); },
    undo() {
      if (!past.length) return;
      ({ width, points } = past.pop());
      selected = stroke = held = null;
      sliding = missed = false;
      check();
    },
  };
}
