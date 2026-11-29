import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forgetLocalScreen, localScreens, rememberLocalScreen, otherScreens } from '../../web/src/host/localScreens.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('a waiting TV tab of this browser is remembered, then forgotten when it starts a game or closes', () => {
  const s = memory();
  rememberLocalScreen(s, 'ABCD');
  rememberLocalScreen(s, 'WXYZ');
  rememberLocalScreen(s, 'ABCD');
  assert.deepEqual(localScreens(s), ['ABCD', 'WXYZ']);
  forgetLocalScreen(s, 'ABCD');
  assert.deepEqual(localScreens(s), ['WXYZ']);
});

test('the launch dialog only offers the TVs of other devices', () => {
  const s = memory();
  rememberLocalScreen(s, 'MINE');
  assert.deepEqual(otherScreens(['MINE', 'SALON'], s), ['SALON']);
});

test('broken or missing storage hides nothing', () => {
  const bad = { getItem: () => '{oops', setItem: () => { throw new Error('quota'); } };
  assert.deepEqual(localScreens(bad), []);
  rememberLocalScreen(bad, 'X');
  assert.deepEqual(otherScreens(['X'], bad), ['X']);
});
