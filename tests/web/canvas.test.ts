import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitScale, listAdd, listMove, listRemove, listSet, readPanels, toggleCorrect } from '../../web/src/admin/canvas/model.ts';

test('the slide keeps its 16:9 shape and fits the free space', () => {
  assert.equal(fitScale(640, 1000, 1280, 720), 0.5);
  assert.equal(fitScale(2560, 360, 1280, 720), 0.5);
  assert.equal(fitScale(0, 0, 1280, 720), 0);
});

test('answer lists: edit, add, remove and move keep the correct answers on their text', () => {
  assert.deepEqual(listSet(['a', 'b'], 1, 'B'), ['a', 'B']);
  assert.deepEqual(listAdd(['a', 'b']), ['a', 'b', '']);
  assert.deepEqual(listRemove(['a', 'b', 'c'], [0, 2], 1), { values: ['a', 'c'], correct: [0, 1] });
  assert.deepEqual(listRemove(['a', 'b', 'c'], [1], 1), { values: ['a', 'c'], correct: [] });
  assert.deepEqual(listMove(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(listMove(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(listMove(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
});

test('several answers can be right; ticking one again unticks it', () => {
  assert.deepEqual(toggleCorrect([0], 2), [0, 2]);
  assert.deepEqual(toggleCorrect([2, 0], 1), [0, 1, 2]);
  assert.deepEqual(toggleCorrect([0, 2], 0), [2]);
});

test('folded panels are remembered, anything unreadable opens both', () => {
  assert.deepEqual(readPanels('{"slides":false,"settings":true}'), { slides: false, settings: true });
  assert.deepEqual(readPanels('oops'), { slides: true, settings: true });
  assert.deepEqual(readPanels(null), { slides: true, settings: true });
});
