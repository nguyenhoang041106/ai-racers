// Everything that is painted on the canvas. The canvas is scaled so that one
// unit is one metre of the ground.
import { CAR } from '../sim/car.js';

const COLOURS = {
  asphalt: '#454b52', line: '#f5f5ef', kerb: '#c8372d', car: '#2f63d8', rival: '#f2a91c', wrecked: '#8b8f94', other: '#e4ddc8',
  glass: '#dce8f5', tyre: '#17191c', edge: '#8d9a7c',
};
const KERB_RADIUS = 22; // bends tighter than this get red and white kerbs

/** Near walls orange, far ones pale, readable on the asphalt and in the side panel. */
export function nearness(share) {
  const near = [255, 98, 46], far = [242, 193, 78];
  const s = Math.min(1, share * 1.6);
  return `rgb(${near.map((v, i) => Math.round(v + (far[i] - v) * s)).join(', ')})`;
}

/** The scale and offset that show the whole ground, centred, in width x height. */
export function fit(ground, width, height) {
  const scale = Math.min(width / ground.width, height / ground.height);
  return { scale, x: (width - ground.width * scale) / 2, y: (height - ground.height * scale) / 2 };
}

const trace = (ctx, line, closed) => {
  ctx.beginPath();
  line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (closed) ctx.closePath();
};

function drawKerbs(ctx, track) {
  const n = track.centre.length;
  const at = (line, i) => line[(i + n) % n];
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const a = at(track.centre, i - 2), b = at(track.centre, i), c = at(track.centre, i + 2);
    const turn = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
    const bend = Math.atan2(Math.sin(turn), Math.cos(turn)) / Math.hypot(c.x - b.x, c.y - b.y);
    if (Math.abs(bend) < 1 / KERB_RADIUS) continue;
    const inner = bend > 0 ? track.right : track.left; // the kerb lies on the inside
    ctx.strokeStyle = i % 2 ? COLOURS.kerb : COLOURS.line;
    trace(ctx, [at(inner, i), at(inner, i + 1)], false);
    ctx.stroke();
  }
}

function drawStart(ctx, track) {
  const { start, width } = track, squares = 8, size = width / squares;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.heading);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < squares; i++) {
      ctx.fillStyle = (row + i) % 2 ? COLOURS.tyre : COLOURS.line;
      ctx.fillRect(CAR.length / 2 + 0.6 + row * size, -width / 2 + i * size, size, size);
    }
  }
  ctx.restore();
}

export function drawTrack(ctx, track) {
  // One thick line along the middle.
  trace(ctx, track.centre, true);
  ctx.strokeStyle = COLOURS.asphalt;
  ctx.lineJoin = 'round';
  ctx.lineWidth = track.width;
  ctx.stroke();
  drawStart(ctx, track);
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 0.5;
  for (const edge of [track.left, track.right]) { trace(ctx, edge, true); ctx.stroke(); }
  drawKerbs(ctx, track);
}

export function drawRays(ctx, racer) {
  const { car, readings, sensors } = racer;
  ctx.lineWidth = 0.35;
  for (const r of readings) {
    ctx.strokeStyle = ctx.fillStyle = nearness(r.distance / sensors.range);
    trace(ctx, [car, r], false);
    ctx.stroke();
    if (!r.hit) continue;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 0.9, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/** @param colour of the body, unless the car is a wreck */
export function drawCar(ctx, car, colour = COLOURS.car) {
  const l = CAR.length, w = CAR.width;
  const box = (x, y, bw, bh, colour) => { ctx.fillStyle = colour; ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh); };
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  for (const side of [-1, 1]) {
    box(-CAR.wheelbase / 2, side * w * 0.46, 0.9, 0.4, COLOURS.tyre);
    ctx.save();
    ctx.translate(CAR.wheelbase / 2, side * w * 0.46);
    ctx.rotate(car.steer);
    box(0, 0, 0.9, 0.4, COLOURS.tyre);
    ctx.restore();
  }
  ctx.fillStyle = car.crashed ? COLOURS.wrecked : colour;
  ctx.beginPath();
  ctx.moveTo(-l / 2, -w * 0.42);
  ctx.lineTo(l * 0.3, -w * 0.42);
  ctx.quadraticCurveTo(l / 2, -w * 0.36, l / 2, 0);
  ctx.quadraticCurveTo(l / 2, w * 0.36, l * 0.3, w * 0.42);
  ctx.lineTo(-l / 2, w * 0.42);
  ctx.closePath();
  ctx.fill();
  box(l * 0.12, 0, 0.7, w * 0.62, COLOURS.glass);
  box(-l * 0.3, 0, 0.4, w * 0.56, COLOURS.glass);
  ctx.restore();
}

/** The best trained car when you race against it. */
export const drawRival = (ctx, car) => drawCar(ctx, car, COLOURS.rival);

/** The rest of the pack, faint enough to leave the best car in front. */
export function drawPack(ctx, cars) {
  ctx.save();
  for (const { racer, state } of cars) {
    ctx.globalAlpha = state === 'driving' ? 0.7 : 0.3;
    drawCar(ctx, racer.car, COLOURS.other);
  }
  ctx.restore();
}

/** An arrow halfway between each two points that shows which way the cars go. */
function drawDirection(ctx, { centre }, points) {
  const size = 1.6, n = centre.length; // metres
  const nearest = ([x, y]) => centre.reduce((best, p, i) =>
    (Math.hypot(p.x - x, p.y - y) < Math.hypot(centre[best].x - x, centre[best].y - y) ? i : best), 0);
  const at = points.map(nearest);
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 0.6;
  at.forEach((from, k) => {
    const steps = (at[(k + 1) % at.length] - from + n) % n;
    if (steps < 5) return; // no room
    const i = (from + Math.round(steps / 2)) % n;
    const a = centre[i], b = centre[(i + 1) % n], heading = Math.atan2(b.y - a.y, b.x - a.x);
    const back = (side) => ({ x: a.x - size * Math.cos(heading + side * 0.8), y: a.y - size * Math.sin(heading + side * 0.8) });
    trace(ctx, [back(1), a, back(-1)], false);
    ctx.stroke();
  });
}

/** @param pixel the size of one pixel of the window in metres, so that points are always easy to see */
export function drawEditor(ctx, editor, ground, pixel) {
  const ring = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); };
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = COLOURS.edge;
  ctx.lineWidth = pixel;
  ctx.setLineDash([6 * pixel, 6 * pixel]);
  ctx.strokeRect(pixel, pixel, ground.width - 2 * pixel, ground.height - 2 * pixel);
  ctx.setLineDash([]);

  if (editor.stroke) {
    trace(ctx, editor.stroke, false);
    ctx.strokeStyle = COLOURS.asphalt;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = editor.width;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = COLOURS.line;
    ctx.lineWidth = 2 * pixel;
    ctx.stroke();
  }
  if (editor.track) {
    drawTrack(ctx, editor.track);
    drawDirection(ctx, editor.track, editor.points);
  }
  editor.points.forEach(([x, y], i) => {
    const chosen = i === editor.selected;
    ring(x, y, (chosen ? 8 : 5.5) * pixel);
    ctx.fillStyle = chosen ? COLOURS.car : COLOURS.line;
    ctx.strokeStyle = chosen ? COLOURS.line : COLOURS.tyre;
    ctx.lineWidth = 2 * pixel;
    ctx.fill();
    ctx.stroke();
  });
  for (const { x, y } of editor.problems.flatMap((p) => p.places)) {
    ring(x, y, editor.width * 0.75);
    for (const [colour, w] of [[COLOURS.line, 7], [COLOURS.kerb, 4]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = w * pixel;
      ctx.stroke();
    }
  }
  ctx.restore();
}
