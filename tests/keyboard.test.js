import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createKeyboard } from '../src/drivers/keyboard.js';

const setup = () => {
  const target = new EventTarget();
  const send = (type, key, more = {}) => {
    const e = Object.assign(new Event(type, { cancelable: true }), { key, ...more });
    target.dispatchEvent(e);
    return e;
  };
  return { target, drive: createKeyboard(target), down: (k, m) => send('keydown', k, m), up: (k) => send('keyup', k) };
};

test('without a key pressed the driver does nothing', () => {
  assert.deepEqual(setup().drive(), { throttle: 0, steer: 0 });
});

test('each arrow key gives its control while it is held', () => {
  for (const [key, want] of [
    ['ArrowUp', { throttle: 1, steer: 0 }], ['ArrowDown', { throttle: -1, steer: 0 }],
    ['ArrowLeft', { throttle: 0, steer: -1 }], ['ArrowRight', { throttle: 0, steer: 1 }],
  ]) {
    const k = setup();
    k.down(key);
    assert.deepEqual(k.drive(), want);
    k.up(key);
    assert.deepEqual(k.drive(), { throttle: 0, steer: 0 });
  }
});

test('throttle and steering work together', () => {
  const k = setup();
  k.down('ArrowUp');
  k.down('ArrowLeft');
  assert.deepEqual(k.drive(), { throttle: 1, steer: -1 });
});

test('opposite keys cancel out', () => {
  const k = setup();
  k.down('ArrowLeft');
  k.down('ArrowRight');
  assert.equal(k.drive().steer, 0);
});

test('leaving the window lets go of all keys', () => {
  const k = setup();
  k.down('ArrowUp');
  k.target.dispatchEvent(new Event('blur'));
  assert.deepEqual(k.drive(), { throttle: 0, steer: 0 });
});

test('arrow keys do not scroll the page, other keys keep their use', () => {
  const k = setup();
  assert.equal(k.down('ArrowDown').defaultPrevented, true);
  assert.equal(k.down('Tab').defaultPrevented, false);
});

test('arrows pressed with Alt, Ctrl or Cmd are left to the browser', () => {
  const k = setup();
  assert.equal(k.down('ArrowLeft', { altKey: true }).defaultPrevented, false);
  assert.equal(k.drive().steer, 0);
});

test('arrow keys pressed in a field or a list belong to that field', () => {
  const { window } = new JSDOM('<input id="name"><select id="list"></select><button id="go">Go</button>');
  const drive = createKeyboard(window);
  const press = (id) => {
    const e = new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    window.document.getElementById(id).dispatchEvent(e);
    return e.defaultPrevented;
  };
  assert.deepEqual([press('name'), press('list'), drive({}).throttle], [false, false, 0]);
  assert.deepEqual([press('go'), drive({}).throttle], [true, 1]);
});
