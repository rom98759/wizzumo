import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tvZoom } from '../../web/src/host/zoom.ts';

test('the TV grows with the screen: 720p as designed, 1080p ×1.5, 4K ×3', () => {
  assert.equal(tvZoom(1280, 720), 1);
  assert.equal(tvZoom(1920, 1080), 1.5);
  assert.equal(tvZoom(3840, 2160), 3);
});

test('the narrower side wins', () => {
  assert.equal(tvZoom(2560, 1080), 1.5, 'ultra-wide: the height decides');
  assert.equal(tvZoom(1920, 1200), 1.5, '16:10: the width decides');
  assert.equal(tvZoom(1366, 768), 1.06);
});

test('a window smaller than the design shrinks the whole TV instead of squeezing the question under the answers', () => {
  assert.equal(tvZoom(1366, 650), 0.9, 'laptop browser, not full screen');
  assert.equal(tvZoom(1024, 600), 0.8);
  assert.equal(tvZoom(1280, 360), 0.5);
});

test('a phone-sized window keeps its own layout', () => {
  assert.equal(tvZoom(390, 844), 1);
  assert.equal(tvZoom(1280, 300), 1);
});
