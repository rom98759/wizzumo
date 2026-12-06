import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFinder, qrModules, QR_SHAPES } from '../../web/src/host/qr.ts';

// a 21 × 21 grid (version 1): the three finders sit in the corners, 7 × 7 each
const SIZE = 21;
const all = '1'.repeat(SIZE * SIZE);

test('isFinder: the three 7 × 7 corners, not the fourth', () => {
  assert.equal(isFinder(0, 0, SIZE), true);
  assert.equal(isFinder(6, 6, SIZE), true);
  assert.equal(isFinder(14, 0, SIZE), true);
  assert.equal(isFinder(0, 14, SIZE), true);
  assert.equal(isFinder(7, 7, SIZE), false);
  assert.equal(isFinder(14, 14, SIZE), false);
});

test('qrModules: every dark module outside the finders, which are drawn whole', () => {
  const dots = qrModules({ size: SIZE, bits: all });
  assert.equal(dots.length, SIZE * SIZE - 3 * 49);
  assert.ok(dots.every(([x, y]) => !isFinder(x, y, SIZE)));
  assert.deepEqual(qrModules({ size: SIZE, bits: '0'.repeat(SIZE * SIZE) }), []);
});

test('three shapes, the classic square first', () => {
  assert.deepEqual(QR_SHAPES, ['square', 'rounded', 'dots']);
});
