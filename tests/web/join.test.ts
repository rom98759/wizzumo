import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AVATARS, PLAYER_COLORS, deviceId, joinErrorField, recentGame, rememberGame, normalizeCode, startingProfile, validateJoin } from '../../web/src/player/join.ts';
import { isDressed } from '../../shared/dressed.ts';

test('normalizeCode keeps the first six digits', () => {
  assert.equal(normalizeCode('48 29-13a7'), '482913');
  assert.equal(normalizeCode('12'), '12');
});

test('validateJoin flags a short code and an empty name', () => {
  const e = validateJoin({ code: '4829', name: '  ' });
  assert.ok(e.code);
  assert.ok(e.name);
  assert.deepEqual(validateJoin({ code: '482913', name: 'Léa' }), {});
});

test('validateJoin refuses names over 20 characters, counting an emoji as one', () => {
  assert.ok(validateJoin({ code: '482913', name: 'a'.repeat(21) }).name);
  assert.deepEqual(validateJoin({ code: '482913', name: '🦊'.repeat(20) }), {});
});

test('server errors map to the field they concern', () => {
  assert.equal(joinErrorField('code').field, 'code');
  assert.equal(joinErrorField('rate').field, 'code');
  assert.equal(joinErrorField('name').field, 'name');
  assert.equal(joinErrorField('started').field, 'form');
  assert.equal(joinErrorField('whatever').field, 'form');
  assert.notEqual(joinErrorField('full').message, '');
});

test('avatars are single emoji and colours are hex the server accepts', () => {
  assert.equal(AVATARS.length, 18);
  for (const a of AVATARS) assert.match(a, /^\p{Extended_Pictographic}/u);
  for (const c of PLAYER_COLORS) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('startingProfile reuses a valid saved look and falls back to a random one', () => {
  assert.deepEqual(startingProfile({ avatar: '🦊', color: '#0f7a80' }), { avatar: '🦊', color: '#0f7a80' });
  assert.equal(startingProfile({ avatar: '~BFFPP', color: null }).avatar, '~BFFPP');
  assert.equal(startingProfile({ avatar: '@panda.crown.-.-.p', color: null }).avatar, '@panda.crown.-.-.p');
  const junk = startingProfile({ avatar: '<img>', color: 'red' });
  assert.ok(isDressed(junk.avatar), 'a new player starts as a random dressed-up animal');
  assert.ok((PLAYER_COLORS as readonly string[]).includes(junk.color));
});

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

test('the last game code is offered back for a few hours only', () => {
  const store = memory();
  assert.equal(recentGame(store, 0), null);
  rememberGame(store, '482913', 1_000);
  assert.equal(recentGame(store, 1_000 + 60_000), '482913');
  assert.equal(recentGame(store, 1_000 + 7 * 3600_000), null);
  store.setItem('kl:last', '{oops');
  assert.equal(recentGame(store, 0), null);
});

test('the device id is made once, then kept', () => {
  const store = memory();
  const a = deviceId(store, () => 'abcdefgh-1234');
  assert.equal(a, 'abcdefgh-1234');
  assert.equal(deviceId(store, () => 'other-id-5678'), 'abcdefgh-1234');
  store.setItem('kl:device', '<bad>');
  assert.equal(deviceId(store, () => 'fresh-id-9999'), 'fresh-id-9999');
  assert.equal(joinErrorField('refused').field, 'form');
});
