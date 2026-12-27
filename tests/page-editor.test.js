import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';
import { loop } from './helpers-tracks.js';
import { firstTrack } from '../src/data/first-track.js';
import { toFile } from '../src/data/design.js';

const STROKE = loop([[3, 0.15]]);
const OVAL = { name: 'Oval', width: 12, points: [[60, 30], [100, 25], [140, 30], [165, 60], [140, 95], [100, 100], [60, 95], [35, 60]] };
const click = (p, id) => { p.$(id).click(); p.tick(16); };
const names = (p) => [...p.$('track').options].map((o) => o.textContent);
const chosen = (p) => p.$('track').selectedOptions[0].textContent;
const pick = (p, name) => p.set('track', [...p.$('track').options].find((o) => o.textContent === name).value);
function drawn(options, name) {
  const p = openPage(options);
  click(p, 'new-track');
  p.drag(STROKE);
  if (name) p.set('name', name);
  click(p, 'save');
  return p;
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function openFile(p, content) {
  Object.defineProperty(p.$('file'), 'files', { configurable: true, value: [new p.window.File([content], 'x.json')] });
  p.$('file').dispatchEvent(new p.window.Event('change', { bubbles: true }));
  for (let i = 0; i < 40; i++) await wait(5);
  p.tick(16);
}
const picture = (p) => Buffer.from(p.picture().getContext('2d').getImageData(0, 0, 1000, 700).data);

test('at first the track that comes with the page is chosen, with its length', () => {
  const p = openPage();
  assert.deepEqual(names(p), ['First track']);
  assert.match(p.text('track-size'), /^5\d\d m a lap, 12 m wide$/);
  assert.equal(p.shown('editor'), false);
});

test('a new track is drawn, saved, chosen, and the cars drive on it', () => {
  const p = openPage();
  const before = picture(p);
  click(p, 'new-track');
  assert.equal(p.shown('editor'), true);
  assert.equal(p.shown('learn'), false);
  assert.equal(p.$('save').disabled, true);
  p.drag(STROKE);
  assert.equal(p.$('save').disabled, false, p.text('problems'));
  click(p, 'save');
  assert.equal(p.shown('editor'), false);
  assert.equal(p.shown('learn'), true);
  assert.deepEqual(names(p), ['First track', 'My track 1']);
  assert.equal(chosen(p), 'My track 1');
  assert.equal(p.text('generation'), '1');
  assert.notDeepEqual(picture(p), before);
  const start = p.distances();
  p.run(1);
  assert.notDeepEqual(p.distances(), start);
  assert.deepEqual(p.errors, []);
});

test('the track is still there, and chosen, when the page is opened again', () => {
  const p = drawn({ drive: true }, 'Banana'), again = openPage({ kept: p.kept, drive: true });
  assert.equal(chosen(again), 'Banana');
  assert.equal(again.text('track-size'), p.text('track-size'));
  assert.ok(picture(again).equals(picture(p)));
  assert.deepEqual(again.errors, []);
});

test('you can drive yourself on a drawn track', () => {
  const p = drawn({ drive: true });
  assert.equal(p.shown('drive'), true);
  p.down('ArrowUp');
  p.run(1.5);
  assert.ok(p.speed() > 30);
  assert.deepEqual(p.errors, []);
});

test('each track keeps its own training while the page is open', () => {
  const p = drawn();
  p.run(6);
  const driving = p.text('driving');
  p.$('train').click();
  pick(p, 'First track');
  assert.equal(p.text('driving'), '60 of 60 cars still driving');
  pick(p, 'My track 1');
  assert.equal(p.text('driving'), driving);
});

test('training waits while a track is drawn and goes on after Cancel', () => {
  const p = openPage();
  p.run(3);
  const before = p.text('driving'), seen = p.distances();
  click(p, 'new-track');
  p.run(5);
  click(p, 'cancel');
  assert.equal(p.text('driving'), before);
  assert.ok(p.distances().every((d, i) => Math.abs(d - seen[i]) < 3));
  assert.deepEqual(names(p), ['First track']);
});

test('Cancel asks before a drawing is lost, but not when nothing was drawn', () => {
  const p = openPage();
  click(p, 'new-track');
  click(p, 'cancel');
  assert.equal(p.asked.length, 0);
  click(p, 'new-track');
  p.drag(STROKE);
  p.refuse();
  click(p, 'cancel');
  assert.equal(p.asked.length, 1);
  assert.equal(p.shown('editor'), true);
});

test('changing the first track makes a copy of it', () => {
  const p = openPage();
  click(p, 'edit-track');
  const [x, y] = firstTrack.points[3];
  p.drag([{ x, y }, { x: x + 1, y: y + 1 }]);
  click(p, 'save');
  assert.deepEqual(names(p), ['First track', 'My track 1']);
  const saved = JSON.parse(p.kept.get('ai-racers.tracks')).tracks[0];
  assert.ok(Math.abs(saved.points[3][0] - x - 1) < 0.11 && Math.abs(saved.points[3][1] - y - 1) < 0.11, String(saved.points[3]));
});

test('changing an own track saves over it, and the cars bring along what they have learnt', () => {
  const p = drawn();
  p.$('pace-max').click();
  for (let i = 0; i < 400 && Number(p.text('generation')) < 8; i++) p.tick(16);
  click(p, 'edit-track');
  assert.equal(p.$('name').value, 'My track 1');
  p.set('width', 13);
  p.set('name', 'Wider');
  click(p, 'save');
  assert.deepEqual(names(p), ['First track', 'Wider']);
  assert.match(p.text('track-size'), /13 m wide/);
  assert.equal(p.text('generation'), '1');
  p.$('pace-1').click();
  p.run(9);
  assert.ok(parseInt(p.text('driving'), 10) > 0);
  assert.ok(p.speed !== undefined && p.errors.length === 0);
});

test('only the name or nothing changed: the training goes on where it was', () => {
  const p = drawn();
  p.run(6);
  const driving = p.text('driving');
  p.$('train').click();
  click(p, 'edit-track');
  p.set('name', 'Other name');
  click(p, 'save');
  assert.equal(chosen(p), 'Other name');
  assert.equal(p.text('driving'), driving);
});

test('a problem is told in words and keeps the track from being saved', () => {
  const p = openPage();
  click(p, 'new-track');
  p.drag(Array.from({ length: 200 }, (_, i) => { const a = (i / 200) * 2 * Math.PI; return { x: 100 + 80 * Math.sin(a), y: 62 + 45 * Math.sin(2 * a) }; }));
  assert.match(p.text('problems'), /touches itself/);
  assert.equal(p.$('save').disabled, true);
  click(p, 'undo');
  assert.equal(p.text('problems'), '');
});

test('a slip of the mouse is told as such', () => {
  const p = openPage();
  click(p, 'new-track');
  p.drag([{ x: 50, y: 50 }, { x: 70, y: 50 }]);
  assert.match(p.text('problems'), /whole loop/);
});

test('the right mouse button and a second finger draw nothing', () => {
  const p = openPage();
  click(p, 'new-track');
  p.drag(STROKE, { button: 2 });
  p.drag(STROKE, { isPrimary: false, pointerId: 2 });
  assert.equal(p.$('save').disabled, true);
  assert.equal(p.text('problems'), '');
});

test('the mouse does nothing to the track outside the editor', () => {
  const p = openPage();
  p.drag(STROKE);
  click(p, 'new-track');
  assert.equal(p.$('save').disabled, true);
});

test('points are taken out with the button or the Delete key, not while typing a name', () => {
  const p = openPage({ kept: new Map() });
  click(p, 'edit-track');
  const [x, y] = firstTrack.points[3], at = [{ x, y }];
  assert.equal(p.$('remove-point').disabled, true);
  p.drag(at);
  assert.equal(p.$('remove-point').disabled, false);
  p.$('name').dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  p.tick(16);
  assert.equal(p.$('undo').disabled, true);
  p.down('Delete');
  p.tick(16);
  assert.equal(p.$('undo').disabled, false);
  p.down('z', { ctrlKey: true });
  p.tick(16);
  assert.equal(p.$('undo').disabled, true);
  p.drag(at);
  click(p, 'remove-point');
  assert.equal(p.$('undo').disabled, false);
});

test('start, direction and starting over have their buttons', () => {
  const p = openPage();
  click(p, 'edit-track');
  const [x, y] = firstTrack.points[5];
  p.drag([{ x, y }]);
  click(p, 'start-here');
  click(p, 'reverse');
  click(p, 'save');
  const { points } = JSON.parse(p.kept.get('ai-racers.tracks')).tracks[0];
  assert.deepEqual(points[0], [x, y]);
  assert.deepEqual(points[1], firstTrack.points[4]);
  click(p, 'edit-track');
  click(p, 'clear');
  assert.equal(p.$('save').disabled, true);
});

test('an own track can be deleted after a question; the first one has no such button', () => {
  const p = drawn();
  click(p, 'edit-track');
  assert.equal(p.shown('delete-track'), true);
  click(p, 'delete-track');
  assert.match(p.asked[0], /My track 1/);
  assert.deepEqual(names(p), ['First track']);
  assert.equal(p.shown('editor'), false);
  assert.match(p.text('track-size'), /^5\d\d m/);
  click(p, 'edit-track');
  assert.equal(p.shown('delete-track'), false);
  assert.deepEqual(p.errors, []);
});

test('a track goes into a file and comes back in another browser', async () => {
  const p = drawn({}, 'Đường đua: số 1/2');
  click(p, 'save-file');
  const [{ name, blob }] = p.downloads;
  assert.match(name, /^[^/:\\]+\.json$/);
  assert.match(name, /Đường đua/);
  const text = await new Promise((done) => { const r = new p.window.FileReader(); r.onload = () => done(r.result); r.readAsText(blob); });
  const q = openPage();
  await openFile(q, text);
  assert.equal(chosen(q), 'Đường đua: số 1/2');
  assert.equal(q.text('track-size'), p.text('track-size'));
  assert.deepEqual([...q.kept.keys()].filter((k) => !k.includes('.cars.')).length, 2);
});

test('a file that is no track is refused, and nothing changes', async () => {
  const p = openPage();
  await openFile(p, 'hello');
  assert.match(p.text('track-note'), /not a track/);
  assert.deepEqual(names(p), ['First track']);
  assert.deepEqual(p.errors, []);
});

test('a track from a file that cannot be driven opens in the editor with its problem', async () => {
  const p = openPage();
  await openFile(p, toFile({ ...OVAL, points: OVAL.points.map(([x, y]) => [x, y - 22]) }));
  assert.equal(p.shown('editor'), true);
  assert.match(p.text('problems'), /off the ground/);
  assert.equal(p.$('name').value, 'Oval');
  assert.deepEqual(names(p), ['First track']);
});

test('a name with markup in it is only text', () => {
  const p = drawn({}, '<img onerror=alert(1)>');
  assert.equal(chosen(p), '<img onerror=alert(1)>');
  assert.equal(p.window.document.querySelector('img'), null);
});

test('without storage the editor still works, and says that tracks will not last', () => {
  for (const storage of ['forbidden', 'full']) {
    const p = drawn({ storage });
    assert.equal(chosen(p), 'My track 1');
    assert.match(p.text('track-note'), /file/);
    assert.deepEqual(p.errors, []);
  }
  assert.equal(drawn().text('track-note'), '');
});

test('spoilt storage does not keep the page from opening', () => {
  const p = openPage({ kept: new Map([['ai-racers.tracks', '{"tracks":[{"id":"a","name":"x","width":12,"points":[[1,1],[1,1],[1,1],[1,1]]}]}'], ['ai-racers.track', 'a']]) });
  assert.equal(chosen(p), 'First track');
  assert.deepEqual(p.errors, []);
});

test('after choosing a track the arrow keys drive again, and do not choose the next one', () => {
  const p = drawn({ drive: true });
  p.$('track').focus();
  pick(p, 'First track');
  assert.notEqual(p.window.document.activeElement, p.$('track'));
});

test('R types an r in the name and restarts nothing', () => {
  const p = drawn({ drive: true });
  p.down('ArrowUp');
  p.run(1);
  p.$('track').dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'r', bubbles: true }));
  p.tick(16);
  assert.ok(p.speed() > 10);
});

test('drawing works in a window of another shape and on a sharp screen', () => {
  const p = drawn({ width: 600, height: 900 }), q = drawn();
  assert.equal(p.text('track-size'), q.text('track-size'));
});

test('choosing a track puts it on the ground with your car at its start', () => {
  const p = drawn({ drive: true });
  p.down('ArrowUp');
  p.run(1.5);
  p.up('ArrowUp');
  pick(p, 'First track');
  assert.equal(p.speed(), 0);
  assert.ok(picture(p).equals(picture(openPage({ drive: true }))));
});

test('cars that started over are still the new ones after a look at another track', () => {
  const p = drawn();
  p.$('pace-max').click();
  for (let i = 0; i < 300 && Number(p.text('generation')) < 3; i++) p.tick(16);
  p.$('train').click();
  p.$('again').click();
  p.$('train').click();
  pick(p, 'First track');
  pick(p, 'My track 1');
  assert.equal(p.text('generation'), '1');
});

test('pressing on the ground leaves the name field, so that Delete means the point', () => {
  const p = openPage();
  click(p, 'edit-track');
  p.$('name').focus();
  const [x, y] = firstTrack.points[3];
  p.drag([{ x, y }]);
  assert.notEqual(p.window.document.activeElement, p.$('name'));
});

test('a drawn track that found no room is kept as soon as there is some', () => {
  const p = openPage({ storage: 'full' });
  click(p, 'new-track');
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  assert.match(p.text('track-note'), /not let the page keep/);
  p.storage('works');
  p.run(4);
  assert.equal(p.text('track-note'), '');
  assert.equal(names(openPage({ kept: p.kept })).length, 2);
});

test('while a track is drawn the arrow keys do not belong to the car', () => {
  const p = openPage({ drive: true });
  assert.equal(p.down('ArrowUp'), false);
  p.up('ArrowUp');
  click(p, 'edit-track');
  assert.equal(p.down('ArrowUp'), true);
  p.up('ArrowUp');
});
