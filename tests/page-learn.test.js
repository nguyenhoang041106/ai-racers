import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';

const text = (p, id) => p.$(id).textContent.trim();
const generation = (p) => Number(text(p, 'generation'));
const driving = (p) => parseInt(text(p, 'driving'), 10);
const pace = (p, name) => p.$(`pace-${name}`).click();
/** Runs at full speed until the condition holds. */
function until(p, done, frames = 400) {
  pace(p, 'max');
  for (let i = 0; i < frames && !done(); i++) p.tick(16);
  assert.ok(done(), 'it never came to that');
}
const shot = (p) => p.picture().getContext('2d').getImageData(0, 0, p.picture().width, p.picture().height).data;
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]; return n; };

test('the page opens with the first generation of 60 cars, already driving', () => {
  const p = openPage();
  assert.deepEqual(p.errors, []);
  assert.equal(generation(p), 1);
  assert.equal(text(p, 'driving'), '60 of 60 cars still driving');
  const before = p.distances();
  p.run(1);
  assert.notDeepEqual(p.distances(), before);
  assert.deepEqual(p.errors, []);
});

test('as cars crash fewer are driving, and then the next generation comes', () => {
  const p = openPage();
  p.run(8);
  assert.ok(driving(p) < 60, `${driving(p)} driving`);
  until(p, () => generation(p) >= 3);
  assert.deepEqual(p.errors, []);
});

test('Pause stops everything, Train goes on from there', () => {
  const p = openPage();
  p.run(2);
  p.$('train').click();
  p.tick(16);
  const still = [p.distances(), text(p, 'driving')], picture = shot(p);
  assert.equal(text(p, 'train'), 'Train');
  p.run(2);
  assert.deepEqual([p.distances(), text(p, 'driving')], still);
  assert.equal(changed(picture, shot(p)), 0);
  p.$('train').click();
  assert.equal(text(p, 'train'), 'Pause');
  p.run(0.5);
  assert.notDeepEqual(p.distances(), still[0]);
});

test('at 5x the same training happens in a fifth of the time', () => {
  const slow = openPage(), fast = openPage();
  pace(fast, '5');
  slow.run(5);
  fast.run(1);
  assert.ok(Math.abs(driving(slow) - driving(fast)) <= 2, `${driving(slow)} and ${driving(fast)}`);
  assert.equal(fast.$('pace-5').getAttribute('aria-pressed'), 'true');
  assert.equal(fast.$('pace-1').getAttribute('aria-pressed'), 'false');
});

test('the best run is told in metres first, and as two clean laps with a time once learnt', () => {
  const p = openPage();
  assert.match(text(p, 'best'), /no run/i);
  until(p, () => generation(p) >= 2);
  assert.match(text(p, 'best'), /^\d+ m, [\d.]+ laps? \(generation \d+\)$/);
  until(p, () => /clean/.test(text(p, 'best')));
  assert.match(text(p, 'best'), /^2 clean laps in \d+\.\d s \(generation \d+\)$/);
  assert.ok(generation(p) < 40, `only in generation ${generation(p)}`);
});

test('a chart shows how far the best car of each generation came, and later the times', () => {
  const p = openPage();
  assert.equal(p.$('chart-metres').hidden, true);
  assert.equal(p.$('chart-time').hidden, true);
  until(p, () => generation(p) >= 4);
  assert.equal(p.$('chart-metres').hidden, false);
  assert.match(text(p, 'chart-metres'), /\d m$/);
  assert.match(p.$('chart-metres').querySelector('svg').getAttribute('aria-label'), /generation/i);
  until(p, () => /clean/.test(text(p, 'best')));
  until(p, () => !p.$('chart-time').hidden);
});

test('pointing at the chart tells the generation and its value', () => {
  const p = openPage();
  until(p, () => generation(p) >= 6);
  p.$('train').click();
  const svg = p.$('chart-metres').querySelector('svg'), note = () => p.$('chart-metres').querySelector('output').textContent;
  const at = (x) => svg.dispatchEvent(new p.window.MouseEvent('pointermove', { clientX: x, bubbles: true }));
  const latest = note();
  at(0);
  assert.match(note(), /^Generation 1: \d+ m$/);
  svg.dispatchEvent(new p.window.MouseEvent('pointerleave'));
  assert.equal(note(), latest);
});

test('with "only the best car" ticked the others vanish from the picture', () => {
  const p = openPage();
  p.run(3);
  p.$('train').click();
  p.tick(16);
  const all = shot(p);
  p.$('only-best').click();
  p.tick(16);
  assert.ok(changed(all, shot(p)) > 100);
});

test('Start over asks first, and then begins again with new brains', () => {
  const p = openPage(), asked = [];
  until(p, () => generation(p) >= 3);
  p.window.confirm = (q) => { asked.push(q); return false; };
  p.$('again').click();
  p.tick(0);
  assert.ok(generation(p) >= 3);
  p.window.confirm = (q) => { asked.push(q); return true; };
  p.$('again').click();
  assert.equal(asked.length, 2);
  pace(p, '1');
  p.tick(16);
  assert.equal(generation(p), 1);
  assert.match(text(p, 'best'), /no run/i);
  assert.equal(p.$('chart-metres').hidden, true);
});

test('while you drive, the training waits', () => {
  const p = openPage();
  p.run(2);
  const before = driving(p);
  p.$('mode-drive').click();
  p.tick(16);
  assert.equal(p.$('learn').hidden, true);
  assert.equal(p.$('drive').hidden, false);
  p.run(20);
  p.$('mode-learn').click();
  p.tick(16);
  assert.equal(p.$('learn').hidden, false);
  assert.equal(p.$('drive').hidden, true);
  assert.equal(p.message(), '');
  assert.equal(generation(p), 1);
  assert.ok(before - driving(p) <= 3, `${before} before, ${driving(p)} after`);
});

test('R does nothing to the training', () => {
  const p = openPage();
  p.run(4);
  const before = p.distances();
  p.down('r');
  p.tick(0);
  assert.deepEqual(p.distances(), before);
});

test('Pause also stops the fastest training', () => {
  const p = openPage();
  until(p, () => generation(p) >= 2);
  p.$('train').click();
  p.tick(16);
  const still = [generation(p), p.distances()];
  for (let i = 0; i < 5; i++) p.tick(16);
  assert.deepEqual([generation(p), p.distances()], still);
});

test('R while the cars learn leaves your own car where it is', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  p.up('ArrowUp');
  p.$('mode-learn').click();
  p.down('r');
  p.$('mode-drive').click();
  p.tick(16);
  assert.ok(p.speed() > 10, `${p.speed()} km/h`);
});
