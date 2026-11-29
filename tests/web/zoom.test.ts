import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tvZoom } from '../../web/src/host/zoom.ts';

test('the TV grows with the screen: 720p as designed, 1080p ×1.5, 4K ×3', () => {
  assert.equal(tvZoom(1280, 720), 1);
  assert.equal(tvZoom(1920, 1080), 1.5);
  assert.equal(tvZoom(3840, 2160), 3);
});

test('the narrower side wins, and a small window is never shrunk below the design', () => {
  assert.equal(tvZoom(2560, 1080), 1.5, 'ultra-wide: the height decides');
  assert.equal(tvZoom(1920, 1200), 1.5, '16:10: the width decides');
  assert.equal(tvZoom(1024, 600), 1);
  assert.equal(tvZoom(1366, 768), 1.06);
});
