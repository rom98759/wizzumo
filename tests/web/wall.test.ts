import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALL_RATIO, layoutWall, noteTilt } from '../../web/src/host/wall.ts';

/** A note's box in wall units: x in % of the width, y in % of the height. */
function box(n: { left: number; top: number }, size: number, ratio: number) {
  return { x0: n.left, x1: n.left + size, y0: n.top, y1: n.top + size * ratio };
}

test('every note of a wall from 1 to 24 ideas stays inside it and none covers another, whatever the wall’s shape', () => {
  for (const ratio of [2.2, WALL_RATIO, 3.4]) for (let n = 1; n <= 24; n++) {
    const { size, notes } = layoutWall(n, ratio);
    assert.equal(notes.length, n);
    const boxes = notes.map((p) => box(p, size, ratio));
    for (const b of boxes) {
      assert.ok(b.x0 >= 0 && b.x1 <= 100.0001 && b.y0 >= 0 && b.y1 <= 100.0001, `n=${n}: a note leaves the wall ${JSON.stringify(b)}`);
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
        assert.ok(apart, `n=${n}: notes ${i} and ${j} overlap`);
      }
    }
  }
});

test('notes shrink as the wall fills, and one lonely idea is not enormous', () => {
  const sizes = [1, 4, 9, 16, 24].map((n) => layoutWall(n).size);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i]! <= sizes[i - 1]!);
  assert.ok(sizes[0]! <= 26);
  assert.ok(sizes[4]! >= 8, 'still readable at 24');
});

test('a note keeps its place when later ideas arrive only if the count does not change the grid', () => {
  // the same count always gives the same wall (no randomness between renders)
  assert.deepEqual(layoutWall(7), layoutWall(7));
});

test('tilt is small, stable per index, and not the same for everybody', () => {
  const tilts = Array.from({ length: 24 }, (_, i) => noteTilt(i));
  assert.ok(tilts.every((d) => Math.abs(d) <= 4));
  assert.equal(noteTilt(5), noteTilt(5));
  assert.ok(new Set(tilts).size > 6);
});

test('no ideas, no notes', () => {
  assert.deepEqual(layoutWall(0).notes, []);
});

import { dotRows, noteLevel } from '../../web/src/host/wall.ts';

test('noteLevel gives short text the big size and long text a smaller one', () => {
  assert.equal(noteLevel('Pizza'), 1);
  assert.equal(noteLevel('Un week-end à Biarritz'), 2);
  assert.equal(noteLevel('Un tour en montgolfière au-dessus des vignes'), 4);
});

test('noteLevel shrinks the text until the longest word is not cut', () => {
  assert.ok(noteLevel('Raclette') >= 2, 'eight letters do not fit at the biggest size');
  assert.ok(noteLevel('Barbecue') >= 2);
  assert.equal(noteLevel('Un barbecue') >= 2, true);
  assert.equal(noteLevel('Anticonstitutionnellement'), 4);
  assert.equal(noteLevel(''), 1);
});

test('dotRows counts the lines of dots so the text can keep clear', () => {
  assert.deepEqual([0, 1, 6, 7, 12, 13, 40].map((v) => dotRows(v)), [0, 1, 1, 2, 2, 3, 3]);
});
