import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';

const click = (p, id) => { p.$(id).click(); p.tick(16); };
const open = (p) => p.$('show-guide').getAttribute('aria-expanded') === 'true' && !p.$('guide').hidden;

test('the guide is closed at first, opens with its button and closes again', () => {
  const p = openPage();
  assert.equal(open(p), false);
  click(p, 'show-guide');
  assert.equal(open(p), true);
  assert.equal(p.window.document.activeElement, p.$('guide'), 'so that the arrow keys scroll it');
  click(p, 'close-guide');
  assert.equal(open(p), false);
  assert.equal(p.window.document.activeElement, p.$('show-guide'));
  click(p, 'show-guide');
  click(p, 'show-guide');
  assert.equal(open(p), false);
});

test('Escape closes the guide, and does nothing else', () => {
  const p = openPage();
  p.down('Escape');
  assert.equal(open(p), false);
  click(p, 'show-guide');
  p.down('Escape');
  assert.equal(open(p), false);
});

test('the guide names every way of using the page, and all the keys', () => {
  const p = openPage(), text = p.$('guide').textContent;
  for (const word of ['Cars learn', 'You drive', 'Race', 'Draw new', 'Settings', 'Start over', 'Save cars to file', '↑', '↓', '←', '→', 'R']) {
    assert.ok(text.includes(word), word);
  }
});

test('the names of buttons in the guide are the ones on the buttons', () => {
  const p = openPage(), names = [...p.window.document.querySelectorAll('aside button, aside summary, aside label')].map((b) => b.textContent.trim());
  const told = [...p.$('guide').querySelectorAll('b')].map((b) => b.textContent);
  assert.ok(told.length >= 8);
  for (const name of told) assert.ok(names.includes(name), name);
});

test('your car waits while you read, and the arrow keys scroll', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  const speed = p.speed();
  assert.ok(speed > 10);
  p.up('ArrowUp');
  click(p, 'show-guide');
  p.run(2);
  assert.equal(p.speed(), speed);
  assert.equal(p.down('ArrowDown'), true, 'the page took the key away from the guide');
  p.up('ArrowDown');
  click(p, 'close-guide');
  p.run(0.5);
  assert.notEqual(p.speed(), speed);
});

test('a race waits while you read, with its countdown', () => {
  const p = openPage();
  p.learn(3);
  click(p, 'mode-race');
  click(p, 'show-guide');
  p.run(5);
  click(p, 'close-guide');
  assert.equal(p.message(), '3');
});

test('R does not restart a race behind the guide', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  p.up('ArrowUp');
  const speed = p.speed();
  click(p, 'show-guide');
  p.down('r');
  p.tick(16);
  assert.equal(p.speed(), speed);
});

test('the cars go on learning while you read', () => {
  const p = openPage();
  click(p, 'show-guide');
  const before = p.distances();
  p.run(1);
  assert.notDeepEqual(p.distances(), before);
});

test('arrow keys are left to the browser while the cars learn or a track is drawn', () => {
  const p = openPage();
  assert.equal(p.down('ArrowDown'), true);
  click(p, 'new-track');
  assert.equal(p.down('ArrowDown'), true);
  click(p, 'cancel');
  click(p, 'mode-drive');
  assert.equal(p.down('ArrowDown'), false);
});

test('no key reaches a track that is being drawn behind the guide', () => {
  const p = openPage();
  click(p, 'edit-track');
  p.pointer('pointerdown', { x: 50, y: 108 });
  p.pointer('pointerup', { x: 50, y: 108 });
  p.tick(16);
  assert.equal(p.$('remove-point').disabled, false);
  click(p, 'show-guide');
  p.down('Delete');
  p.tick(16);
  assert.equal(p.$('undo').disabled, true);
  p.down('Escape');
  p.down('Delete');
  p.tick(16);
  assert.equal(p.$('undo').disabled, false);
});

test('a key let go while the guide is open is let go', () => {
  const p = openPage({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  click(p, 'show-guide');
  p.up('ArrowUp');
  click(p, 'close-guide');
  const speed = p.speed();
  p.run(0.5);
  assert.ok(p.speed() < speed);
});

test('the guide begins at its top each time', () => {
  const p = openPage();
  click(p, 'show-guide');
  p.$('guide').scrollTop = 300;
  click(p, 'close-guide');
  click(p, 'show-guide');
  assert.equal(p.$('guide').scrollTop, 0);
});
