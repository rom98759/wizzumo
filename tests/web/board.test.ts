import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factOnReveal, tween } from '../../web/src/host/board.ts';

test('tween eases from the old score to the new one and lands exactly', () => {
  assert.equal(tween(1000, 1640, 0), 1000);
  assert.equal(tween(1000, 1640, 1), 1640);
  const mid = tween(1000, 1640, 0.5);
  assert.ok(mid > 1320 && mid < 1640, String(mid));
  assert.equal(Number.isInteger(mid), true);
  assert.equal(tween(0, 10, 2), 10);
});

test('the funny line stays on the reveal only when no leaderboard follows', () => {
  assert.equal(factOnReveal('quiz', 0, 10, true), false);
  assert.equal(factOnReveal('quiz', 9, 10, true), true);
  assert.equal(factOnReveal('poll', 3, 10, true), true);
  assert.equal(factOnReveal('quiz', 0, 10, false), true);
  assert.equal(factOnReveal('word_cloud', 9, 10, false), false, 'the cloud takes the whole screen');
});
