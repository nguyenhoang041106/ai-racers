import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';
import { loop } from './helpers-tracks.js';
import { SETTINGS, USUAL } from '../src/learn/setup.js';

const click = (p, id) => { p.$(id).click(); p.tick(16); };
const generation = (p) => Number(p.text('generation'));
const stored = (p, id = 'first') => JSON.parse(p.kept.get(`ai-racers.cars.${id}`));
const slide = (p, key, value) => p.set(`set-${key}`, String(value));
const values = (p) => Object.fromEntries(Object.keys(SETTINGS).map((key) => [key, Number(p.$(`set-${key}`).value)]));
const cars = (p) => p.text('driving').match(/of (\d+) cars/)[1];
const sensors = (p) => [...p.$('sensors').children].map((li) => li.firstChild.textContent);
function untilNext(p) {
  const { textContent } = p.$('generation');
  click(p, 'pace-5');
  for (let i = 0; i < 2000 && p.$('generation').textContent === textContent; i++) p.tick(16);
  click(p, 'pace-1');
}

test('the settings are folded away, and show the usual values with their limits', () => {
  const p = openPage();
  assert.equal(p.$('settings').tagName, 'DETAILS');
  assert.equal(p.$('settings').open, false);
  assert.deepEqual(values(p), USUAL);
  for (const [key, { low, high, step }] of Object.entries(SETTINGS)) {
    const { min, max, step: by, labels } = p.$(`set-${key}`);
    assert.deepEqual([min, max, by].map(Number), [low, high, step], key);
    assert.ok(labels[0].textContent.trim(), `${key} has no label`);
  }
  assert.deepEqual(['count', 'change', 'strength', 'sensors', 'range', 'cells'].map((k) => p.text(`set-${k}-value`)), ['60', '20%', '0.4', '5', '60 m', '6']);
  const under = (id) => [...p.$(id).querySelectorAll('input')].map((i) => i.id);
  assert.deepEqual(under('settings-now'), ['set-count', 'set-change', 'set-strength']);
  assert.deepEqual(under('settings-new'), ['set-sensors', 'set-range', 'set-cells']);
  assert.equal(p.$('set-change').getAttribute('aria-valuetext'), '20%');
});

test('the number of cars changes with the next generation', () => {
  const p = openPage();
  slide(p, 'count', 20);
  assert.equal(p.text('set-count-value'), '20');
  assert.equal(cars(p), '60');
  untilNext(p);
  assert.equal(cars(p), '20');
  assert.equal(generation(p), 2);
  assert.equal(p.shown('use-settings'), false, 'nothing has to start over for that');
});

test('mutation is tuned without losing what was learnt', () => {
  const p = openPage();
  p.learn(4);
  const best = p.text('best');
  slide(p, 'change', 0.35);
  slide(p, 'strength', 1);
  assert.equal(p.text('set-change-value'), '35%');
  assert.equal(p.text('set-strength-value'), '1.0');
  assert.equal(p.text('best'), best);
  p.leave();
  assert.deepEqual(stored(p).setup, { ...USUAL, change: 0.35, strength: 1 });
});

test('a new number of sensors waits for a new start, and the page offers it', () => {
  const p = openPage();
  p.learn(3);
  assert.equal(p.shown('use-settings'), false);
  slide(p, 'sensors', 7);
  assert.equal(p.$('use-settings').hidden, false);
  assert.equal(p.distances().length, 5, 'the cars of now keep theirs');
  assert.ok(generation(p) >= 3);
  slide(p, 'sensors', 5);
  assert.equal(p.$('use-settings').hidden, true, 'back again, nothing to do');
  slide(p, 'sensors', 7);
  click(p, 'use-settings');
  assert.equal(p.asked.length, 1);
  assert.equal(generation(p), 1);
  assert.equal(p.distances().length, 7);
  assert.equal(p.$('use-settings').hidden, true);
  assert.deepEqual(p.errors, []);
});

test('whoever says no to starting over keeps the cars and the choice', () => {
  const p = openPage();
  p.learn(3);
  slide(p, 'range', 30);
  p.refuse();
  click(p, 'use-settings');
  assert.ok(generation(p) >= 3);
  assert.equal(p.$('use-settings').hidden, false);
  assert.equal(p.text('set-range-value'), '30 m');
});

test('Start over takes the new sensors and brains too', () => {
  const p = openPage();
  slide(p, 'cells', 3);
  slide(p, 'range', 40);
  click(p, 'again');
  p.leave();
  assert.deepEqual(stored(p).setup, { ...USUAL, cells: 3, range: 40 });
  assert.equal(stored(p).brains[0].length, 6 * 3 + 3 + 3 * 2 + 2);
  assert.equal(p.$('use-settings').hidden, true);
});

test('every sensor has a name that says where it looks', () => {
  const p = openPage();
  assert.deepEqual(sensors(p), ['Left', 'Half left', 'Ahead', 'Half right', 'Right']);
  const with_ = (n) => { slide(p, 'sensors', n); click(p, 'use-settings'); return sensors(p); };
  assert.deepEqual(with_(3), ['Left', 'Ahead', 'Right']);
  assert.deepEqual(with_(7), ['Left', '60° left', '30° left', 'Ahead', '30° right', '60° right', 'Right']);
  assert.deepEqual(with_(9), ['Left', '68° left', 'Half left', '23° left', 'Ahead', '23° right', 'Half right', '68° right', 'Right']);
});

test('your own car has the sensors of the cars that learn, also right after a new start', () => {
  const p = openPage();
  slide(p, 'sensors', 9);
  slide(p, 'range', 20);
  click(p, 'use-settings');
  click(p, 'mode-drive');
  assert.equal(p.distances().length, 9);
  assert.ok(p.distances().every((d) => d <= 20));
  const full = [...p.$('sensors').children].filter((li) => li.children[1].textContent === '20 m or more');
  assert.ok(full.length);
  for (const li of full) assert.equal(li.querySelector('i').style.transform, 'scaleX(1)', 'a full bar is the range of the sensors');
});

test('a best car with other sensors can be raced', () => {
  const p = openPage();
  slide(p, 'sensors', 3);
  slide(p, 'range', 40);
  click(p, 'use-settings');
  p.learn(4);
  const best = parseInt(p.text('best'), 10);
  click(p, 'mode-race');
  p.run(63);
  assert.deepEqual(p.errors, []);
  assert.equal(p.text('race-state'), `You win: the best car hit the wall after ${best} m.`, 'the very run it trained');
});

test('the usual settings come back with one button', () => {
  const p = openPage();
  assert.equal(p.$('usual-settings').disabled, true);
  slide(p, 'count', 100);
  slide(p, 'sensors', 9);
  assert.equal(p.$('usual-settings').disabled, false);
  click(p, 'usual-settings');
  assert.deepEqual(values(p), USUAL);
  assert.equal(p.$('use-settings').hidden, true);
  untilNext(p);
  assert.equal(cars(p), '60');
  assert.equal(p.$('usual-settings').disabled, true);
});

test('the settings come back with the cars when the page is opened again', () => {
  const p = openPage();
  slide(p, 'sensors', 7);
  slide(p, 'count', 30);
  click(p, 'use-settings');
  p.learn(3);
  slide(p, 'strength', 0.8);
  p.leave();
  const q = openPage({ kept: p.kept });
  assert.deepEqual(values(q), { ...USUAL, sensors: 7, count: 30, strength: 0.8 });
  assert.equal(q.distances().length, 7);
  assert.equal(cars(q), '30');
});

test('a changed setting is kept even when no generation passes after it', () => {
  const p = openPage();
  p.learn(3);
  click(p, 'train');
  p.run(4);
  slide(p, 'change', 0.1);
  p.run(4);
  assert.equal(stored(p).setup.change, 0.1);
});

test('every track has its own settings; a new track begins with those on show', () => {
  const p = openPage();
  slide(p, 'count', 30);
  click(p, 'new-track');
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  assert.equal(cars(p), '30');
  assert.equal(values(p).count, 30);
  slide(p, 'count', 90);
  p.set('track', 'first');
  assert.equal(values(p).count, 30);
});

test('a choice not taken up is forgotten with the next track', () => {
  const p = openPage();
  click(p, 'new-track');
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  slide(p, 'sensors', 9);
  p.set('track', 'first');
  assert.equal(values(p).sensors, 5);
  assert.equal(p.$('use-settings').hidden, true);
});

test('on a changed track the cars keep their settings with their brains', () => {
  const p = openPage();
  slide(p, 'sensors', 7);
  click(p, 'use-settings');
  click(p, 'new-track');
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  p.learn(3);
  slide(p, 'sensors', 3); // not taken up
  click(p, 'edit-track');
  p.set('width', '11');
  click(p, 'save');
  assert.equal(p.distances().length, 7);
  assert.equal(generation(p), 1);
  p.learn(3);
  assert.deepEqual(p.errors, []);
});

test('cars from a file bring their settings', async () => {
  const p = openPage();
  slide(p, 'sensors', 9);
  slide(p, 'count', 20);
  click(p, 'use-settings');
  p.learn(3);
  click(p, 'save-cars');
  const text = await p.handed(), q = openPage();
  await q.open(text);
  assert.deepEqual(values(q), { ...USUAL, sensors: 9, count: 20 });
  assert.equal(q.distances().length, 9);
});
