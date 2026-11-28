import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factOnReveal, loadTvPrefs, miniBoardSize, saveTvPrefs, tween } from '../../web/src/host/board.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('miniBoardSize shows everyone in a small group, then a bit more than a top 3', () => {
  assert.equal(miniBoardSize(0), 0);
  assert.equal(miniBoardSize(3), 3);
  assert.equal(miniBoardSize(5), 5);
  assert.equal(miniBoardSize(12), 5);
  assert.equal(miniBoardSize(25), 6);
  assert.equal(miniBoardSize(200), 7);
});

test('tween eases from the old score to the new one and lands exactly', () => {
  assert.equal(tween(1000, 1640, 0), 1000);
  assert.equal(tween(1000, 1640, 1), 1640);
  const mid = tween(1000, 1640, 0.5);
  assert.ok(mid > 1320 && mid < 1640, String(mid));
  assert.equal(Number.isInteger(mid), true);
  assert.equal(tween(0, 10, 2), 10);
});

test('tv prefs default to showing the mini board and survive bad storage', () => {
  const s = memory();
  assert.deepEqual(loadTvPrefs(s), { miniBoard: true });
  saveTvPrefs(s, { miniBoard: false });
  assert.deepEqual(loadTvPrefs(s), { miniBoard: false });
  s.setItem('kl:pref:tv', '{oops');
  assert.deepEqual(loadTvPrefs(s), { miniBoard: true });
});

test('the funny line stays on the reveal only when no leaderboard follows', () => {
  assert.equal(factOnReveal('quiz', 0, 10), false);
  assert.equal(factOnReveal('quiz', 9, 10), true);
  assert.equal(factOnReveal('poll', 3, 10), true);
});
