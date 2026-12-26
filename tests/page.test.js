import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildPage } from '../tools/build.mjs';
import { openPage } from './helpers-page.js';

test('driving starts with a standing car and five readings', () => {
  const p = openPage({ drive: true });
  assert.deepEqual(p.errors, []);
  assert.equal(p.speed(), 0);
  assert.equal(p.distances().length, 5);
  assert.ok(p.distances().every((d) => d > 0));
  assert.equal(p.message(), '');
});

test('holding the up arrow makes the car go and changes the readings', () => {
  const p = openPage({ drive: true });
  const before = p.distances();
  p.down('ArrowUp');
  p.run(1.5);
  assert.ok(p.speed() > 30, `${p.speed()} km/h`);
  assert.notDeepEqual(p.distances(), before);
  assert.deepEqual(p.errors, []);
});

test('driving into a wall stops the car, says so, and R brings it back', () => {
  const p = openPage({ drive: true });
  const start = p.distances();
  p.down('ArrowUp');
  p.run(12);
  assert.match(p.message(), /wall/i);
  assert.equal(p.speed(), 0);
  p.up('ArrowUp');
  p.down('r');
  p.tick(16);
  assert.equal(p.message(), '');
  assert.deepEqual(p.distances(), start);
});

test('the button brings the car back as well', () => {
  const p = openPage({ drive: true });
  const start = p.distances();
  p.down('ArrowUp');
  p.run(1);
  p.up('ArrowUp');
  p.$('restart').click();
  p.tick(16);
  assert.equal(p.speed(), 0);
  assert.deepEqual(p.distances(), start);
});

test('Ctrl+R stays the browser\'s own reload', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  p.down('r', { ctrlKey: true });
  p.tick(16);
  assert.ok(p.speed() > 10);
});

test('the car goes equally fast on a slow and on a fast screen', () => {
  const speeds = [30, 60, 144].map((fps) => {
    const p = openPage({ drive: true });
    p.down('ArrowUp');
    p.run(1, fps);
    return p.speed();
  });
  assert.ok(Math.max(...speeds) - Math.min(...speeds) <= 1, speeds.join(', '));
});

test('after a long pause, as with a hidden tab, the car has not driven on by itself', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(0.5);
  const before = p.speed();
  p.tick(60000);
  assert.ok(p.speed() - before < 10, `${before} to ${p.speed()}`);
  assert.equal(p.message(), '');
});

test('the car and its rays are drawn, and move', () => {
  const p = openPage({ drive: true });
  const pixels = () => p.picture().getContext('2d').getImageData(0, 0, p.picture().width, p.picture().height).data;
  const a = pixels();
  p.down('ArrowUp');
  p.run(1);
  const b = pixels();
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) changed++;
  assert.ok(changed > 200, `${changed} pixels changed`);
});

test('the page asks for nothing from outside itself', () => {
  const html = buildPage();
  assert.doesNotMatch(html, /https?:\/\/|\bfetch\(|XMLHttpRequest|WebSocket|<link|@import|src=/);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
});

test('the ready page in the folder is built from the present code', () => {
  const file = new URL('../ai-racers.html', import.meta.url);
  assert.ok(existsSync(file), 'ai-racers.html is missing');
  assert.ok(readFileSync(file, 'utf8') === buildPage(), 'ai-racers.html is out of date: run "npm run build"');
});
