import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerLine, type LineInput } from '../../server/engine/lines.ts';

type R = { answered: boolean; accuracy: number; elapsedMs: number | null };
const ok = (ms: number): R => ({ answered: true, accuracy: 1, elapsedMs: ms });
const wrong: R = { answered: true, accuracy: 0, elapsedMs: 3000 };
const none: R = { answered: false, accuracy: 0, elapsedMs: null };
function input(rows: [string, R, boolean?][]): LineInput {
  return { players: rows.map(([name, r, connected = true]) => ({ id: name, name, connected, ...r })) };
}

test('the fastest right answer is told so', () => {
  assert.deepEqual(playerLine('Léa', input([['Léa', ok(1000)], ['Tom', ok(4000)], ['Zoé', wrong]])), { kind: 'fastest' });
});

test('otherwise names the right answerer just behind, with the gap in seconds', () => {
  const i = input([['Léa', ok(1000)], ['Tom', ok(2000)], ['Kevin', ok(4200)], ['Zoé', wrong]]);
  assert.deepEqual(playerLine('Tom', i), { kind: 'beat', name: 'Kevin', seconds: 2 });
});

test('a gap under half a second is a photo finish', () => {
  const i = input([['Léa', ok(1000)], ['Tom', ok(2000)], ['Kevin', ok(2300)]]);
  assert.deepEqual(playerLine('Tom', i), { kind: 'beat', name: 'Kevin', seconds: 0 });
});

test('the only one right, and everybody right', () => {
  assert.deepEqual(playerLine('Léa', input([['Léa', ok(3000)], ['Tom', wrong], ['Zoé', none]])), { kind: 'alone' });
  assert.deepEqual(playerLine('Zoé', input([['Léa', ok(1000)], ['Zoé', ok(3000)]])), { kind: 'everyone' });
});

test('wrong answers get company, or a lonely line', () => {
  const crowd = input([['Léa', ok(1000)], ['Tom', wrong], ['Zoé', wrong], ['Max', none]]);
  assert.deepEqual(playerLine('Tom', crowd), { kind: 'crowd', wrong: 2, others: 3 });
  assert.deepEqual(playerLine('Tom', input([['Léa', ok(1000)], ['Tom', wrong], ['Zoé', ok(2000)]])), { kind: 'onlyMe' });
  assert.deepEqual(playerLine('Tom', input([['Léa', wrong], ['Tom', wrong]])), { kind: 'nobody' });
  assert.deepEqual(playerLine('Max', crowd), { kind: 'late' });
});

test('players who left do not count, and a lone player gets no comparison', () => {
  assert.deepEqual(playerLine('Léa', input([['Léa', ok(3000)], ['Tom', none, false]])), null);
  assert.deepEqual(playerLine('Tom', input([['Léa', ok(1000)], ['Tom', wrong], ['Zoé', none, false]])), { kind: 'onlyMe' });
});
