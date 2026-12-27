import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './helpers-page.js';
import { loop } from './helpers-tracks.js';
import { firstTrack } from '../src/data/first-track.js';

const click = (p, id) => { p.$(id).click(); p.tick(16); };
const names = (p) => [...p.$('track').options].map((o) => o.textContent);
const generation = (p) => Number(p.text('generation'));
const stored = (p, id = 'first') => { const s = p.kept.get(`ai-racers.cars.${id}`); return s ? JSON.parse(s) : null; };
const trained = (n, options) => { const p = openPage(options); p.learn(n); return p; };
function drawn(p) {
  click(p, 'new-track');
  p.drag(loop([[3, 0.15]]));
  click(p, 'save');
  return p.$('track').value;
}

test('closing the page and opening it again goes on with the same cars', () => {
  const p = trained(6);
  click(p, 'train');
  p.leave();
  const q = openPage({ kept: p.kept });
  assert.equal(generation(q), generation(p));
  assert.equal(q.text('best'), p.text('best'));
  assert.equal(q.shown('chart-metres'), true);
  assert.equal(q.text('driving'), '60 of 60 cars still driving');
  click(q, 'mode-race');
  assert.equal(q.message(), '3', 'they can be raced at once');
  assert.deepEqual(q.errors, []);
});

test('the cars are kept while they learn, without waiting for the page to close', () => {
  const p = trained(5);
  p.run(4);
  assert.ok(stored(p).generation >= 5, `${stored(p).generation}`);
});

test('keeping the cars does not happen at every generation of a fast training', () => {
  const p = openPage();
  p.$('pace-max').click();
  const from = generation(p);
  for (let i = 0; i < 120; i++) p.tick(16); // two seconds
  assert.ok(generation(p) - from > 4, `only ${generation(p) - from} generations`);
  const writes = p.writes.filter((k) => k.includes('cars')).length;
  assert.ok(writes <= 2, `${writes} times`);
});

test('nothing is written again while nothing is learnt', () => {
  const p = trained(3);
  click(p, 'mode-drive');
  p.run(4);
  const { length } = p.writes;
  p.run(10);
  p.leave();
  assert.equal(p.writes.length, length);
});

test('cars that were only looked at are not written again', () => {
  const p = trained(4);
  p.leave();
  const q = openPage({ kept: p.kept });
  click(q, 'train');
  q.run(4);
  q.leave();
  assert.deepEqual(q.writes, []);
});

test('when the browser has room again the cars are kept after all, and the warning goes', () => {
  const p = trained(3, { storage: 'full' });
  click(p, 'train');
  p.run(4);
  assert.match(p.text('track-note'), /cars/);
  p.storage('works');
  p.run(4);
  assert.equal(stored(p).generation, generation(p));
  assert.equal(p.text('track-note'), '');
});

test('after Start over the old cars do not come back', () => {
  const p = trained(4);
  p.leave();
  click(p, 'again');
  p.leave();
  const q = openPage({ kept: p.kept });
  assert.equal(generation(q), 1);
  assert.match(q.text('best'), /no run/i);
});

test('every track keeps its own cars, and a deleted track takes them along', () => {
  const p = trained(4);
  const id = drawn(p);
  p.learn(3);
  p.leave();
  const q = openPage({ kept: p.kept });
  assert.equal(generation(q), generation(p));
  q.set('track', 'first');
  assert.ok(generation(q) >= 4);
  q.set('track', id);
  click(q, 'edit-track');
  click(q, 'delete-track');
  q.run(4);
  q.leave();
  assert.equal(stored(q, id), null);
  assert.ok(stored(q));
});

test('on a changed track the cars that learnt before are there again after closing', () => {
  const p = openPage(), id = drawn(p);
  p.learn(4);
  p.leave();
  const learnt = stored(p, id).brains;
  click(p, 'edit-track');
  p.set('width', '11');
  click(p, 'save');
  p.leave();
  const s = stored(p, id);
  assert.equal(s.generation, 1);
  assert.equal(s.width, 11);
  assert.deepEqual(s.brains, learnt);
  assert.equal(generation(openPage({ kept: p.kept })), 1);
});

test('cars go into a file and drive in another browser, on the track they know', async () => {
  const p = openPage();
  drawn(p);
  p.learn(5);
  click(p, 'train');
  click(p, 'save-cars');
  assert.match(p.downloads[0].name, /^My track 1.*\.json$/);
  assert.notEqual(p.downloads[0].name, 'My track 1.json', 'the file of the track has this name');
  const q = openPage();
  await q.open(await p.handed());
  assert.deepEqual(names(q), ['First track', 'My track 1']);
  assert.equal(q.$('track').selectedOptions[0].textContent, 'My track 1');
  assert.equal(generation(q), generation(p));
  assert.equal(q.text('best'), p.text('best'));
  assert.match(q.text('track-note'), /generation \d+/);
  assert.equal(q.$('track-note').className, 'good', 'this is no warning');
  await q.open('hello');
  assert.equal(q.$('track-note').className, '');
  assert.deepEqual(q.asked, []);
  assert.deepEqual(q.errors, []);
  q.leave();
  assert.equal(generation(openPage({ kept: q.kept })), generation(p));
});

test('cars for a track that is already there use that one, and replace its cars only after a question', async () => {
  const p = trained(5);
  click(p, 'save-cars');
  const file = await p.handed();
  const fresh = openPage();
  await fresh.open(file);
  assert.deepEqual(names(fresh), ['First track']);
  assert.ok(generation(fresh) >= 5);
  assert.deepEqual(fresh.asked, []);

  const q = trained(3);
  click(q, 'train');
  const before = generation(q);
  q.refuse();
  await q.open(file);
  assert.match(q.asked[0], /First track/);
  assert.equal(generation(q), before);
  const r = trained(3);
  click(r, 'train');
  await r.open(file);
  assert.ok(generation(r) >= 5);
});

test('the question also comes when the cars of that track are only in the storage', async () => {
  const p = trained(5);
  click(p, 'save-cars');
  const file = await p.handed();
  drawn(p);
  p.leave();
  const q = openPage({ kept: p.kept }); // opens with the drawn track
  await q.open(file);
  assert.equal(q.asked.length, 1);
});

test('during a race the opened cars become the opponent', async () => {
  const p = trained(6);
  click(p, 'save-cars');
  const q = openPage();
  click(q, 'mode-race');
  await q.open(await p.handed());
  assert.equal(q.message(), '3');
  assert.equal(q.text('race-best'), p.text('best'));
});

test('there is nothing to save before the first generation is over', () => {
  const p = openPage();
  assert.equal(p.$('save-cars').disabled, true);
  p.learn(2);
  assert.equal(p.$('save-cars').disabled, false);
  click(p, 'again');
  assert.equal(p.$('save-cars').disabled, true);
});

test('files with damaged cars, or with a track nobody can drive, are refused', async () => {
  const p = trained(3);
  click(p, 'save-cars');
  const good = JSON.parse(await p.handed());
  const q = openPage();
  await q.open(JSON.stringify({ ...good, brains: [[1, 2, 3]] }));
  assert.match(q.text('track-note'), /damaged/);
  await q.open(JSON.stringify({ ...good, track: { ...firstTrack, points: firstTrack.points.map(([x, y]) => [x + 60, y]) } }));
  assert.match(q.text('track-note'), /cannot be driven/);
  assert.deepEqual(names(q), ['First track']);
  assert.equal(generation(q), 1);
  assert.deepEqual(q.errors, []);
});

test('spoilt cars in the storage do not keep the page from opening', () => {
  for (const text of ['{', 'null', JSON.stringify({ version: 1, width: firstTrack.width, points: firstTrack.points, generation: 9, brains: 'x' })]) {
    const p = openPage({ kept: new Map([['ai-racers.cars.first', text]]) });
    assert.equal(generation(p), 1);
    assert.deepEqual(p.errors, []);
  }
});

test('a browser that keeps nothing is told about, for the cars too', () => {
  for (const storage of ['forbidden', 'full']) {
    const p = trained(2, { storage });
    p.run(4);
    assert.match(p.text('track-note'), /cars.*file/, storage);
    assert.deepEqual(p.errors, []);
  }
});
