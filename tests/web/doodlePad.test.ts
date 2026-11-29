import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendPoint, canStartStroke, inkUsed, toPoint } from '../../web/src/player/doodlePad.ts';
import { MAX_DOODLE_STROKES } from '../../shared/doodle.ts';

test('toPoint maps a touch inside the pad to 0..1 and clamps outside it', () => {
  const rect = { left: 100, top: 50, width: 200, height: 200 };
  assert.deepEqual(toPoint(rect, 200, 150), [0.5, 0.5]);
  assert.deepEqual(toPoint(rect, 0, 999), [0, 1]);
  assert.deepEqual(toPoint(rect, 999, -5), [1, 0]);
});

test('appendPoint ignores tiny moves so a trembling finger does not flood the stroke', () => {
  const s = { c: 1, pts: [[0.5, 0.5]] as [number, number][] };
  assert.equal(appendPoint(s, [0.5005, 0.5]), s);
  const longer = appendPoint(s, [0.6, 0.5]);
  assert.equal(longer.pts.length, 2);
  assert.equal(s.pts.length, 1, 'the earlier stroke is not mutated');
});

test('inkUsed grows with the drawing and says full when it cannot fit', () => {
  assert.equal(inkUsed([]), 0);
  const small = inkUsed([{ c: 0, pts: [[0.1, 0.1], [0.9, 0.9]] }]);
  assert.ok(small > 0 && small < 0.2);
  const dense = Array.from({ length: MAX_DOODLE_STROKES }, (_, k) => ({
    c: 0,
    pts: Array.from({ length: 60 }, (_, i) => [((i * 7 + k * 3) % 40) / 40, ((i * 13 + k) % 40) / 40] as [number, number]),
  }));
  assert.equal(inkUsed(dense), 1);
});

test('no new stroke once the limit is reached', () => {
  const strokes = Array.from({ length: MAX_DOODLE_STROKES }, () => ({ c: 0, pts: [[0.1, 0.1]] as [number, number][] }));
  assert.equal(canStartStroke(strokes), false);
  assert.equal(canStartStroke(strokes.slice(1)), true);
});
