import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, isPlayerView, screenStart } from '../../web/src/net/session.ts';

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    map: m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

test('player session round-trips per code', () => {
  const s = createSession(fakeStorage());
  s.savePlayer('482913', { playerId: 'p1', token: 't1' });
  s.savePlayer('111111', { playerId: 'p2', token: 't2' });
  assert.deepEqual(s.loadPlayer('482913'), { playerId: 'p1', token: 't1' });
  s.clearPlayer('482913');
  assert.equal(s.loadPlayer('482913'), null);
  assert.deepEqual(s.loadPlayer('111111'), { playerId: 'p2', token: 't2' });
});

test('host session round-trips and clears', () => {
  const s = createSession(fakeStorage());
  assert.equal(s.loadHost(), null);
  s.saveHost({ code: '482913', hostToken: 'h' });
  assert.deepEqual(s.loadHost(), { code: '482913', hostToken: 'h' });
  s.clearHost();
  assert.equal(s.loadHost(), null);
});

test('corrupted or malformed entries read as null', () => {
  const st = fakeStorage();
  const s = createSession(st);
  st.map.set('kl:player:482913', '{oops');
  st.map.set('kl:host', JSON.stringify({ code: 42 }));
  assert.equal(s.loadPlayer('482913'), null);
  assert.equal(s.loadHost(), null);
});

test('isPlayerView tells player and host views apart', () => {
  assert.equal(isPlayerView({ phase: 'lobby', me: {} } as never), true);
  assert.equal(isPlayerView({ phase: 'lobby', players: [] } as never), false);
});

test('the screen and the remote keep separate sessions in the same tab', () => {
  const s = createSession(fakeStorage());
  s.saveHost({ code: '111111', hostToken: 'screen' });
  s.saveRemote({ code: '222222', hostToken: 'remote' });
  assert.equal(s.loadHost()?.code, '111111');
  assert.equal(s.loadRemote()?.code, '222222');
  s.clearRemote();
  assert.equal(s.loadHost()?.code, '111111');
});

test('a screen asked to launch a quiz starts it instead of resuming the saved game', () => {
  const saved = { code: '111111', hostToken: 'x' };
  assert.equal(screenStart('quiz-a', saved), null);
  assert.deepEqual(screenStart(null, saved), saved);
  assert.equal(screenStart(null, null), null);
});
