import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initHistory, record, redo, undo } from '../../web/src/admin/history.ts';

test('typing in one field is a single undo step, a pause starts a new one', () => {
  let h = initHistory('');
  h = record(h, 'a', 'title', 0);
  h = record(h, 'ab', 'title', 300);
  h = record(h, 'abc', 'title', 600);
  h = record(h, 'abc d', 'title', 3000);
  assert.equal(h.present, 'abc d');
  h = undo(h);
  assert.equal(h.present, 'abc');
  h = undo(h);
  assert.equal(h.present, '');
  assert.equal(undo(h), h, 'nothing left to undo');
});

test('a different field or a discrete change is its own step', () => {
  let h = initHistory(0);
  h = record(h, 1, 'title', 0);
  h = record(h, 2, 'q0', 100);
  h = record(h, 3, '', 200);
  h = record(h, 4, '', 250);
  assert.deepEqual(h.past, [0, 1, 2, 3]);
});

test('redo replays what was undone until a new change is made', () => {
  let h = initHistory('x');
  h = record(h, 'y', '', 0);
  h = undo(h);
  assert.equal(h.present, 'x');
  h = redo(h);
  assert.equal(h.present, 'y');
  h = undo(h);
  h = record(h, 'z', '', 5000);
  assert.equal(redo(h), h, 'the undone branch is gone');
});

test('typing right after an undo does not merge into the undone step', () => {
  let h = initHistory('');
  h = record(h, 'a', 'title', 0);
  h = undo(h);
  h = record(h, 'b', 'title', 100);
  assert.deepEqual(undo(h).present, '');
});

test('a change that is not recorded keeps the history, and old steps are dropped past the limit', () => {
  let h = initHistory(0);
  h = record(h, 1, '', 0);
  h = undo(h);
  h = record(h, 0.5, null, 10);
  assert.equal(h.present, 0.5);
  assert.deepEqual(h.future, [1]);
  let big = initHistory(0);
  for (let i = 1; i <= 150; i++) big = record(big, i, '', i * 2000);
  assert.equal(big.past.length, 100);
  assert.equal(big.past[0], 50);
});
