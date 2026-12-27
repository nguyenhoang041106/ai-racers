import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';
import { loop } from './helpers-tracks.js';
import { play, playedKeys } from './helpers-player.js';
import { buildTrack } from '../src/sim/track.js';
import { firstTrack } from '../src/data/first-track.js';

const click = (p, id) => { p.$(id).click(); p.tick(16); };
const cells = (p, row) => [...p.$('race-times').rows[row].cells].map((c) => c.textContent.trim());
const pixels = (p) => p.picture().getContext('2d').getImageData(0, 0, 1000, 700).data;
/** How many pixels have this colour, give or take a little. */
function count(p, [r, g, b]) {
  const d = pixels(p);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 12;
  return n;
}
const BLUE = [0x2f, 0x63, 0xd8], AMBER = [0xf2, 0xa9, 0x1c], FAR_RAY = [242, 193, 78];
/** A page whose cars have learnt for some generations, in the race. The start light is on. */
function racing(generation = 8, options) {
  const p = openPage(options);
  p.learn(generation);
  click(p, 'mode-race');
  return p;
}

test('without a trained car there is no race yet, and the page says what to do', () => {
  const p = openPage();
  click(p, 'mode-race');
  assert.match(p.message(), /no trained car.*let the cars learn/i);
  assert.equal(p.shown('race-now'), false);
  p.down('ArrowUp');
  p.down('r');
  p.run(5);
  assert.equal(p.speed(), 0);
  assert.match(p.message(), /no trained car/i);
  assert.deepEqual(p.errors, []);
});

test('the race has its own panel, with the opponent in words', () => {
  const p = racing(4);
  assert.equal(p.$('mode-race').getAttribute('aria-pressed'), 'true');
  assert.equal(p.$('mode-learn').getAttribute('aria-pressed'), 'false');
  assert.equal(p.$('mode-drive').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(['learn', 'race', 'drive', 'sees', 'tracks'].map(p.shown), [false, true, true, false, true]);
  assert.equal(p.text('race-best'), p.text('best'));
  click(p, 'mode-drive');
  assert.deepEqual(['learn', 'race', 'drive', 'sees'].map(p.shown), [false, false, true, true]);
  assert.equal(p.message(), '');
});

test('the countdown holds both cars, then they go', () => {
  const p = racing();
  p.down('ArrowUp');
  const seen = [];
  for (let i = 0; i < 60 * 5; i++) {
    if (seen.at(-1) !== p.message()) seen.push(p.message());
    if (/^\d$/.test(p.message())) assert.equal(p.speed(), 0);
    p.tick(1000 / 60);
  }
  assert.deepEqual(seen.slice(0, 5), ['3', '2', '1', 'Go', '']);
});

test('two cars stand on the track, yours blue and the best car amber', () => {
  const p = racing();
  assert.ok(count(p, BLUE) > 40, `${count(p, BLUE)} blue pixels`);
  assert.ok(count(p, AMBER) > 40, `${count(p, AMBER)} amber pixels`);
  assert.equal(count(p, FAR_RAY), 0, 'no sensor lines in a race');
  click(p, 'mode-drive');
  assert.equal(count(p, AMBER), 0);
  assert.ok(count(p, FAR_RAY) > 10);
});

test('the best car drives its laps, with times in the panel, and wins if you only stand there', () => {
  const p = racing(10);
  p.run(3 + 5);
  assert.match(p.text('race-state'), /^\d+ m behind$/);
  assert.equal(p.text('race-lap'), '1 of 3');
  assert.deepEqual(cells(p, 1), ['Lap 1', '', '']);
  p.run(140, 20);
  assert.match(p.text('race-state'), /^The best car wins: 3 laps in \d+\.\d s\.$/);
  const [one, two, three, all] = [1, 2, 3, 4].map((row) => cells(p, row));
  for (const row of [one, two, three, all]) assert.match(row[2], /^\d+\.\d$/, row.join(' '));
  assert.ok(Math.abs(Number(one[2]) + Number(two[2]) + Number(three[2]) - Number(all[2])) < 0.21);
  assert.deepEqual([one[1], two[1], three[1]], ['', '', '']);
  assert.equal(p.message(), '', 'your own race is still open');
});

test('hitting the wall ends your race, and R begins another', () => {
  const p = racing(10);
  p.down('ArrowUp');
  p.run(14);
  assert.match(p.message(), /^You hit the wall after \d+ m, so the best car wins\. Press R to race again\.$/);
  p.up('ArrowUp');
  p.down('r');
  p.tick(16);
  assert.equal(p.message(), '3');
  assert.equal(p.speed(), 0);
  p.run(4.5);
  assert.equal(p.message(), '');
  click(p, 'restart');
  assert.equal(p.message(), '3');
});

test('ahead or behind is told while you race', () => {
  const p = racing(3);
  p.run(3);
  p.down('ArrowDown');
  p.run(2);
  assert.match(p.text('race-state'), /behind/);
  p.down('r');
  p.up('ArrowDown');
  p.down('ArrowUp');
  p.run(5);
  assert.match(p.text('race-state'), /^\d+ m (ahead|behind)$|wall/);
});

test('the training waits during a race, and the next race is against what is best then', () => {
  const p = racing(4);
  const before = p.text('generation'), rival = p.text('race-best');
  p.run(8);
  click(p, 'mode-learn');
  assert.equal(p.text('generation'), before);
  p.learn(14);
  click(p, 'mode-race');
  assert.notEqual(p.text('race-best'), rival);
  assert.equal(p.text('race-best'), p.text('best'));
  assert.equal(p.message(), '3');
});

test('another track has its own best car, or none yet', () => {
  const p = racing(4);
  click(p, 'new-track');
  assert.equal(p.message(), '');
  assert.equal(p.shown('race'), false);
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  assert.match(p.message(), /no trained car/i);
  assert.equal(p.text('race-best'), 'No run is over yet');
  p.set('track', 'first');
  assert.equal(p.message(), '3');
  assert.deepEqual(p.errors, []);
});

test('a race waits while a track is changed', () => {
  const p = racing(4);
  p.run(1.5);
  assert.equal(p.message(), '2');
  click(p, 'edit-track');
  p.run(5);
  click(p, 'cancel');
  assert.equal(p.message(), '2');
});

test('leaving the race for driving alone puts your car back at the start', () => {
  const p = racing(4);
  p.down('ArrowUp');
  p.run(5);
  p.up('ArrowUp');
  click(p, 'mode-drive');
  assert.equal(p.speed(), 0);
  const alone = openPage({ drive: true });
  assert.deepEqual(p.distances(), alone.distances());
});

test('a whole race with the keys: three laps, their times, and the winner', () => {
  const { keys, race } = playedKeys(buildTrack(firstTrack));
  assert.equal(race.you.state, 'finished');
  const p = racing(2); // these cars still hit the wall
  while (/^\d$/.test(p.message())) p.tick(1000 / 60);
  play(p, keys);
  p.run(0.2);
  const time = race.you.time.toFixed(1);
  assert.match(p.message(), new RegExp(`^You win: the best car hit the wall after \\d+ m\\. Your 3 laps took ${time.replace('.', '\\.')} s\\. Press R to race again\\.$`));
  assert.deepEqual([1, 2, 3].map((row) => cells(p, row)[1]), race.you.laps.map((t) => t.toFixed(1)));
  assert.deepEqual(cells(p, 4), ['All', time, 'Wall']);
  assert.equal(p.text('race-lap'), '3 of 3');
  assert.deepEqual(p.errors, []);
});
