import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudSizes, rulerRows, sliderPercent } from '../../web/src/host/reveal.ts';

test('sliderPercent places a value on the ruler, clamped', () => {
  assert.equal(sliderPercent(1889, 1800, 2000), 44.5);
  assert.equal(sliderPercent(1700, 1800, 2000), 0);
  assert.equal(sliderPercent(2500, 1800, 2000), 100);
});

test('cloudSizes scales word sizes on the most given answer', () => {
  assert.deepEqual(cloudSizes([{ count: 1 }, { count: 4 }, { count: 0 }]), [1, 5, 0]);
  assert.deepEqual(cloudSizes([]), []);
  assert.deepEqual(cloudSizes([{ count: 1 }, { count: 100 }]), [1, 5]);
});

test('close guesses on the ruler stack up instead of hiding each other', () => {
  assert.deepEqual(rulerRows([10, 11, 50, 12, 90], 4), [0, 1, 0, 2, 0]);
  assert.deepEqual(rulerRows([10, 20, 30], 4), [0, 0, 0]);
  // past the last row they share it rather than climbing off the screen
  assert.ok(rulerRows(Array.from({ length: 30 }, () => 50), 4, 6).every((r) => r <= 5));
});
