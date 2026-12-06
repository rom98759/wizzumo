import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, boardRatio, fromLatLon, haversineKm, pinAccuracy, pinDistance, radiusOnBoard, toLatLon } from '../../shared/pin.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { isScored } from '../../shared/scoring.ts';

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b} (±${tol})`);

test('Paris to Angoulême is about 390 km as the crow flies', () => {
  near(haversineKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.6484, lon: 0.1562 }), 393, 5);
});

test('a map point and its latitude/longitude convert both ways', () => {
  const p = fromLatLon('france', { lat: 45.6484, lon: 0.1562 });
  assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
  const back = toLatLon('france', p);
  near(back.lat, 45.6484, 1e-9);
  near(back.lon, 0.1562, 1e-9);
  assert.deepEqual(toLatLon('monde', { x: 0.5, y: 0 }), { lat: MAPS.monde.north, lon: 0 });
});

test('on a map the distance is in km; on a photo, in % of its width', () => {
  const paris = fromLatLon('france', { lat: 48.8566, lon: 2.3522 });
  const angouleme = fromLatLon('france', { lat: 45.6484, lon: 0.1562 });
  const d = pinDistance({ kind: 'map', map: 'france' }, paris, angouleme);
  assert.equal(d.unit, 'km');
  near(d.value, 393, 5);
  // a 2:1 photo: half its height is a quarter of its width
  assert.deepEqual(pinDistance({ kind: 'image', url: '/uploads/a.jpg', ratio: 2 }, { x: 0.5, y: 0 }, { x: 0.5, y: 0.5 }), { value: 25, unit: '%' });
});

test('the board keeps the shape of its map or photo', () => {
  near(boardRatio({ kind: 'map', map: 'monde' }), 360 / (MAPS.monde.north - MAPS.monde.south), 1e-9);
  assert.equal(boardRatio({ kind: 'image', url: '/uploads/a.jpg', ratio: 1.5 }), 1.5);
});

test('all the points inside the circle, then fewer and fewer up to 4 times its radius', () => {
  assert.equal(pinAccuracy(10, 50), 1);
  assert.equal(pinAccuracy(50, 50), 1);
  assert.equal(pinAccuracy(125, 50), 0.5);
  assert.equal(pinAccuracy(200, 50), 0);
  assert.equal(pinAccuracy(900, 50), 0);
});

test('a pin question needs a board, a target on it and a circle; it is scored', () => {
  const ok = validateQuiz({ title: 'T', questions: [{ type: 'pin', question: 'Où est Angoulême ?', board: { kind: 'map', map: 'france' }, target: { x: 0.36, y: 0.6 }, label: 'Angoulême' }] });
  assert.ok(ok.ok, JSON.stringify(!ok.ok && ok.issues));
  const q = ok.quiz.questions[0]!;
  assert.ok(q.type === 'pin');
  assert.equal(q.radius, 50, 'France: 50 km by default');
  assert.equal(isScored(q), true);
  const photo = validateQuiz({ title: 'T', questions: [{ type: 'pin', question: 'Où est Céline ?', board: { kind: 'image', url: '/uploads/scene.jpg', ratio: 1.5 }, target: { x: 0.2, y: 0.3 } }] });
  assert.ok(photo.ok);
  assert.equal(photo.quiz.questions[0]!.type === 'pin' && photo.quiz.questions[0]!.radius, 5, 'a photo: 5 % of its width');
  const bad = (extra: Record<string, unknown>) =>
    validateQuiz({ title: 'T', questions: [{ type: 'pin', question: '?', board: { kind: 'map', map: 'france' }, target: { x: 0.5, y: 0.5 }, ...extra }] }).ok;
  assert.equal(bad({ board: { kind: 'map', map: 'lune' } }), false);
  assert.equal(bad({ target: { x: 1.2, y: 0.5 } }), false);
  assert.equal(bad({ target: undefined }), false);
  assert.equal(bad({ radius: 0 }), false);
  assert.equal(bad({ board: { kind: 'image', url: 'javascript:alert(1)', ratio: 1 } }), false);
  // the game's own pictures can be a board too (the demo quiz uses one), any other local path cannot
  assert.equal(bad({ board: { kind: 'image', url: '/avatars/base-panda.svg', ratio: 1 } }), true);
  assert.equal(bad({ board: { kind: 'image', url: '/maps/monde.svg', ratio: 2.5 } }), true);
  assert.equal(bad({ board: { kind: 'image', url: '/api/media', ratio: 1 } }), false);
  assert.equal(bad({ board: { kind: 'image', url: '/avatars/../api/x', ratio: 1 } }), false);
});

test('the circle drawn on the board: its radius as a share of the board height', () => {
  // France is about 1120 km from south to north: 56 km is about 5 %
  near(radiusOnBoard({ kind: 'map', map: 'france' }, 56), 56 / (111.32 * (MAPS.france.north - MAPS.france.south)), 1e-9);
  // a photo twice as wide as high: 5 % of the width is 10 % of the height
  near(radiusOnBoard({ kind: 'image', url: '/u.jpg', ratio: 2 }, 5), 0.1, 1e-9);
});

test('on a map the target can be given as latitude and longitude (handy for the MCP)', () => {
  const r = validateQuiz({ title: 'T', questions: [{ type: 'pin', question: 'Où est Angoulême ?', board: { kind: 'map', map: 'france' }, target: { lat: 45.6484, lon: 0.1562 } }] });
  assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
  const q = r.quiz.questions[0]!;
  assert.ok(q.type === 'pin');
  const want = fromLatLon('france', { lat: 45.6484, lon: 0.1562 });
  near(q.target.x, want.x, 1e-9);
  near(q.target.y, want.y, 1e-9);
  const off = validateQuiz({ title: 'T', questions: [{ type: 'pin', question: 'Où est Tokyo ?', board: { kind: 'map', map: 'france' }, target: { lat: 35.68, lon: 139.69 } }] });
  assert.equal(off.ok, false, 'outside the map');
});
