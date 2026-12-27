import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTrack } from '../src/sim/check-track.js';
import { firstTrack } from '../src/data/first-track.js';

const ground = firstTrack.ground;
const kinds = (points, width = 12) => checkTrack({ points, width }, ground).problems.map((p) => p.kind);
const OVAL = [[60, 30], [100, 25], [140, 30], [165, 60], [140, 95], [100, 100], [60, 95], [35, 60]];

test('the first track and a plain oval are fine, and come built', () => {
  const { track, problems } = checkTrack(firstTrack, ground);
  assert.deepEqual(problems, []);
  assert.ok(track.length > 500);
  assert.deepEqual(kinds(OVAL), []);
});

test('a bend that folds its inner edge is found, at the place where it is', () => {
  const pin = OVAL.map((p) => [...p]);
  pin.splice(2, 0, [118, 27], [120, 60], [122, 27]);
  const { problems } = checkTrack({ points: pin, width: 12 }, ground);
  const tight = problems.find((p) => p.kind === 'tight');
  assert.ok(tight, problems.map((p) => p.kind).join());
  assert.ok(tight.places.some((p) => Math.hypot(p.x - 120, p.y - 58) < 12), JSON.stringify(tight.places));
});

test('the same bend may be fine on a narrow track and too tight on a wide one', () => {
  const small = [[80, 50], [100, 48], [120, 50], [128, 60], [120, 70], [100, 72], [80, 70], [72, 60]];
  assert.ok(!kinds(small, 8).includes('tight'));
  assert.ok(kinds(small, 16).includes('tight'));
});

test('a figure of eight crosses itself, in the middle', () => {
  const eight = [[100, 62], [130, 35], [165, 40], [170, 80], [135, 92], [70, 35], [35, 40], [30, 80], [65, 92]];
  const { problems } = checkTrack({ points: eight, width: 12 }, ground);
  const cross = problems.find((p) => p.kind === 'crossing');
  assert.ok(cross);
  assert.ok(cross.places.every((p) => Math.hypot(p.x - 100, p.y - 62) < 20), JSON.stringify(cross.places));
});

test('two stretches side by side are fine until their edges meet', () => {
  const pinched = (gap) => [[40, 30], [100, 62 - gap / 2], [160, 30], [175, 62], [160, 95], [100, 62 + gap / 2], [40, 95], [25, 62]];
  assert.deepEqual(kinds(pinched(17)), []);
  assert.ok(kinds(pinched(10)).includes('crossing'));
});

test('a track that leaves the ground is found', () => {
  const out = OVAL.map(([x, y]) => [x, y - 22]);
  const { problems } = checkTrack({ points: out, width: 12 }, ground);
  assert.deepEqual(problems.map((p) => p.kind), ['outside']);
  assert.ok(problems[0].places.every((p) => p.y < 12));
});

test('a very short lap is refused', () => {
  const ring = Array.from({ length: 8 }, (_, i) => [100 + 14 * Math.cos((i * Math.PI) / 4), 60 + 14 * Math.sin((i * Math.PI) / 4)]);
  assert.deepEqual(kinds(ring, 8), ['short']);
});

test('too few points, or all in one place, give a problem and never an error', () => {
  for (const points of [[], [[10, 10]], [[10, 10], [50, 50], [90, 10]], Array(9).fill([50, 50])]) {
    const { track, problems } = checkTrack({ points, width: 12 }, ground);
    assert.equal(track, null);
    assert.deepEqual(problems.map((p) => p.kind), ['short']);
  }
});

test('two points on the same spot do no harm', () => {
  const { track, problems } = checkTrack({ points: [...OVAL.slice(0, 3), OVAL[2], ...OVAL.slice(3), OVAL[0]], width: 12 }, ground);
  assert.deepEqual(problems, []);
  assert.ok(track.centre.every((p) => Number.isFinite(p.x + p.y)));
});

test('every problem says in words what to do', () => {
  const { problems } = checkTrack({ points: OVAL.map(([x, y]) => [x, y - 22]), width: 12 }, ground);
  assert.match(problems[0].text, /\w+.*\.$/);
});

test('all four sides of the ground are watched', () => {
  for (const [dx, dy] of [[0, -22], [0, 18], [-30, 0], [30, 0]]) {
    assert.deepEqual(kinds(OVAL.map(([x, y]) => [x + dx, y + dy])), ['outside'], `${dx},${dy}`);
  }
});

test('a folded bend is one problem, not two, and its marks do not pile up', () => {
  const points = OVAL.map((p) => [...p]);
  points.splice(2, 0, [112, 27], [115, 42], [124, 27]);
  const { problems } = checkTrack({ points, width: 16 }, ground);
  assert.deepEqual(problems.map((p) => p.kind), ['tight']);
  const [{ places }] = problems;
  places.forEach((a, i) => places.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 8)));
});
