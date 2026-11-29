import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_MAX, boardBox, panBy, startView, zoomBy } from '../../web/src/player/pinView.ts';

test('the pin starts in the middle of the board, whole board in view', () => {
  assert.deepEqual(startView(), { center: { x: 0.5, y: 0.5 }, zoom: 1 });
});

test('the board fills the frame at zoom 1 (keeping its shape) and grows with the zoom, centred on the crosshair', () => {
  // a 2:1 board in a 300×300 frame: 300×150, the middle of the board on the middle of the frame
  assert.deepEqual(boardBox({ center: { x: 0.5, y: 0.5 }, zoom: 1 }, 2, 300, 300), { width: 300, height: 150, left: 0, top: 75 });
  // zoom 2 on the top left corner: that corner sits under the crosshair
  assert.deepEqual(boardBox({ center: { x: 0, y: 0 }, zoom: 2 }, 2, 300, 300), { width: 600, height: 300, left: 150, top: 150 });
});

test('dragging moves the board under the crosshair, the other way round, and never off the board', () => {
  const v = { center: { x: 0.5, y: 0.5 }, zoom: 1 };
  // drag the board 30 px left on a 300 px wide board: the crosshair now points 10 % further right
  assert.deepEqual(panBy(v, -30, 0, 300, 150).center, { x: 0.6, y: 0.5 });
  assert.deepEqual(panBy(v, 900, -900, 300, 150).center, { x: 0, y: 1 });
});

test('zoom stays between 1 and the maximum and keeps the point under the crosshair', () => {
  const v = { center: { x: 0.3, y: 0.7 }, zoom: 1 };
  assert.deepEqual(zoomBy(v, 2), { center: { x: 0.3, y: 0.7 }, zoom: 2 });
  assert.equal(zoomBy(v, 0.5).zoom, 1);
  assert.equal(zoomBy({ ...v, zoom: ZOOM_MAX }, 2).zoom, ZOOM_MAX);
});
