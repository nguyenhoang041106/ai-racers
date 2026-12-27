import test from 'node:test';
import assert from 'node:assert/strict';
import { createLibrary } from '../src/data/library.js';
import { readDesign, toFile, fromFile } from '../src/data/design.js';
import { firstTrack } from '../src/data/first-track.js';

const OVAL = { name: 'Oval', width: 12, points: [[60, 30], [100, 25], [140, 30], [165, 60], [140, 95], [100, 100], [60, 95], [35, 60]] };
const box = (start = {}) => {
  const kept = new Map(Object.entries(start));
  return { kept, getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
};
const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };

test('at first there is only the track that comes with the page', () => {
  const l = createLibrary(box());
  assert.deepEqual(l.list().map((t) => t.name), ['First track']);
  assert.equal(l.list()[0].own, false);
  assert.equal(l.chosen().name, 'First track');
});

test('a saved track is still there after the page was closed, and still chosen', () => {
  const storage = box(), saved = createLibrary(storage).save(OVAL);
  createLibrary(storage).choose(saved.id);
  const l = createLibrary(storage);
  assert.deepEqual(l.list().map((t) => t.name), ['First track', 'Oval']);
  assert.deepEqual(l.chosen().points, OVAL.points);
  assert.equal(l.chosen().width, 12);
  assert.equal(l.chosen().own, true);
});

test('saving with an id replaces that track and keeps its place', () => {
  const l = createLibrary(box()), a = l.save(OVAL), b = l.save({ ...OVAL, name: 'Other' });
  l.save({ ...OVAL, name: 'Wide oval', width: 15 }, a.id);
  assert.deepEqual(l.list().map((t) => [t.id, t.name, t.width]).slice(1), [[a.id, 'Wide oval', 15], [b.id, 'Other', 12]]);
});

test('the track that comes with the page cannot be replaced or removed', () => {
  const l = createLibrary(box()), [{ id }] = l.list();
  const copy = l.save({ ...OVAL, name: 'Mine' }, id);
  assert.notEqual(copy.id, id);
  l.remove(id);
  assert.deepEqual(l.list().map((t) => t.name), ['First track', 'Mine']);
  assert.deepEqual(l.list()[0].points, firstTrack.points);
});

test('a removed track is gone for good, and the first one is chosen instead', () => {
  const storage = box(), l = createLibrary(storage), { id } = l.save(OVAL);
  l.choose(id);
  l.remove(id);
  assert.equal(l.chosen().name, 'First track');
  assert.equal(createLibrary(storage).list().length, 1);
});

test('two tracks never have the same name', () => {
  const l = createLibrary(box());
  l.save(OVAL); l.save(OVAL); l.save(OVAL); l.save({ ...OVAL, name: 'First track' });
  assert.deepEqual(l.list().map((t) => t.name), ['First track', 'Oval', 'Oval (2)', 'Oval (3)', 'First track (2)']);
});

test('saving a track again under its own name leaves the name alone', () => {
  const l = createLibrary(box()), { id } = l.save(OVAL);
  assert.equal(l.save({ ...OVAL, width: 10 }, id).name, 'Oval');
});

test('a free name is offered for a new track', () => {
  const l = createLibrary(box());
  assert.equal(l.freeName(), 'My track 1');
  l.save({ ...OVAL, name: 'My track 1' });
  assert.equal(l.freeName(), 'My track 2');
});

test('tracks saved in a second window are not lost', () => {
  const storage = box(), a = createLibrary(storage), b = createLibrary(storage);
  a.save({ ...OVAL, name: 'From a' });
  b.save({ ...OVAL, name: 'From b' });
  assert.deepEqual(createLibrary(storage).list().map((t) => t.name), ['First track', 'From a', 'From b']);
});

test('without storage tracks last as long as the page, and it says so', () => {
  for (const storage of [null, full]) {
    const l = createLibrary(storage), t = l.save(OVAL);
    l.choose(t.id);
    assert.equal(l.lasting, false);
    assert.equal(l.chosen().name, 'Oval');
    assert.equal(l.list().length, 2);
  }
  const l = createLibrary(box());
  l.save(OVAL);
  assert.equal(l.lasting, true);
});

test('spoilt storage gives the first track, not an error', () => {
  for (const text of ['', '{', 'null', '7', '{"tracks":5}', '{"tracks":[null,{"id":"x"}]}']) {
    const l = createLibrary(box({ 'ai-racers.tracks': text, 'ai-racers.track': 'gone' }));
    assert.equal(l.list().length, 1, text);
    assert.equal(l.chosen().name, 'First track');
  }
});

test('one spoilt track does not take the others with it', () => {
  const storage = box();
  createLibrary(storage).save(OVAL);
  const data = JSON.parse(storage.kept.get('ai-racers.tracks'));
  data.tracks.unshift({ id: 'bad', name: 'Bad', width: 'wide', points: [] });
  storage.kept.set('ai-racers.tracks', JSON.stringify(data));
  assert.deepEqual(createLibrary(storage).list().map((t) => t.name), ['First track', 'Oval']);
});

test('a track goes into a file and comes back the same', () => {
  assert.deepEqual(fromFile(toFile(OVAL)), OVAL);
});

test('a file that is no track is refused in plain words', () => {
  for (const text of ['', 'hello', '[]', '{}', 'null', JSON.stringify({ ...OVAL, points: [[1, 2]] })]) {
    assert.throws(() => fromFile(text), { message: /not a track/i }, text);
  }
});

test('values out of all reason are not taken for a design', () => {
  const bad = (more) => assert.equal(readDesign({ ...OVAL, ...more }), null, JSON.stringify(more).slice(0, 60));
  assert.deepEqual(readDesign(OVAL), OVAL);
  bad({ width: 3 }); bad({ width: 60 }); bad({ width: '12' }); bad({ width: null });
  bad({ points: [[1, 2, 3], ...OVAL.points] });
  bad({ points: [['1', 2], ...OVAL.points] });
  bad({ points: [[1e9, 2], ...OVAL.points] });
  bad({ points: Array(500).fill([1, 2]) });
  bad({ name: 5 });
});

test('names are trimmed, cut to a sensible length, and never empty', () => {
  assert.equal(readDesign({ ...OVAL, name: '  a \n b  ' }).name, 'a b');
  assert.equal(readDesign({ ...OVAL, name: 'x'.repeat(99) }).name.length, 40);
  assert.equal(readDesign({ ...OVAL, name: '   ' }).name, 'Track');
});

test('points that lie on one spot are no design, for nothing can be built from them', () => {
  assert.equal(readDesign({ ...OVAL, points: Array(9).fill([50, 50]) }), null);
});

test('when there is room again the tracks are kept after all', () => {
  const kept = new Map(), shelf = { full: true, getItem: (k) => kept.get(k) ?? null, setItem(k, v) { if (this.full && v.length > 20) throw new Error('full'); kept.set(k, v); } };
  const l = createLibrary(shelf), { id } = l.save({ ...firstTrack, name: 'Drawn' });
  l.choose(id); // short enough to fit, which says nothing about the tracks
  assert.equal(l.lasting, false);
  l.retry();
  assert.equal(l.lasting, false);
  assert.equal(l.chosen().name, 'Drawn', 'still there while the page is open');
  shelf.full = false;
  l.retry();
  assert.equal(l.lasting, true);
  assert.equal(createLibrary(shelf).chosen().name, 'Drawn');
});

test('trying again does nothing while all is well, or without any storage', () => {
  let writes = 0;
  createLibrary({ getItem: () => null, setItem: () => { writes++; } }).retry();
  assert.equal(writes, 0);
  const none = createLibrary(null);
  none.retry();
  assert.equal(none.lasting, false);
});

test('tracks that another window saved while this one had no room are not lost', async () => {
  const kept = new Map(), shelf = { full: false, getItem: (k) => kept.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('full'); kept.set(k, v); } };
  const a = createLibrary(shelf), b = createLibrary(shelf);
  shelf.full = true;
  a.save({ ...firstTrack, name: 'Mine' });
  shelf.full = false;
  await new Promise((done) => setTimeout(done, 5)); // the time of saving is the id
  b.save({ ...firstTrack, name: 'Theirs' });
  a.retry();
  assert.deepEqual(createLibrary(shelf).list().map((t) => t.name), ['First track', 'Theirs', 'Mine']);
});

const shelfOf = () => {
  const kept = new Map();
  return { full: false, getItem: (k) => kept.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('full'); kept.set(k, v); } };
};

test('what was done without room is done once there is some: changed, chosen, removed', () => {
  const shelf = shelfOf(), l = createLibrary(shelf);
  const a = l.save({ ...OVAL, name: 'Changed' });
  shelf.full = true;
  l.save({ ...OVAL, name: 'Changed', width: 15 }, a.id);
  const b = l.save({ ...OVAL, name: 'Dropped' }), c = l.save({ ...OVAL, name: 'Chosen' });
  l.remove(b.id);
  l.choose(c.id);
  assert.deepEqual(l.list().slice(1).map((t) => [t.name, t.width]), [['Changed', 15], ['Chosen', 12]]);
  shelf.full = false;
  l.retry();
  const later = createLibrary(shelf);
  assert.deepEqual(later.list().slice(1).map((t) => [t.name, t.width]), [['Changed', 15], ['Chosen', 12]]);
  assert.equal(later.chosen().name, 'Chosen');
});

test('a track removed in another window stays removed', () => {
  const shelf = shelfOf(), a = createLibrary(shelf);
  const { id } = a.save({ ...OVAL, name: 'Gone' });
  createLibrary(shelf).remove(id);
  a.save({ ...OVAL, name: 'New' });
  assert.deepEqual(createLibrary(shelf).list().map((t) => t.name), ['First track', 'New']);
});
