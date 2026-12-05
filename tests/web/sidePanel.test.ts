import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEME_IDS } from '../../shared/themes.ts';
import { OWN_SETTINGS, THEME_GROUPS, TYPE_GROUPS, TYPE_ORDER, clampWidth, gridMove, overlays, readSide, themeColumns } from '../../web/src/admin/sidePanel.ts';

test('every slide type is in exactly one group, and so is every theme', () => {
  const types = TYPE_GROUPS.flatMap((g) => g.types);
  assert.equal(types.length, new Set(types).size);
  assert.deepEqual(new Set(types), new Set(TYPE_ORDER));
  const themes = THEME_GROUPS.flatMap((g) => g.themes);
  assert.equal(themes.length, new Set(themes).size);
  assert.deepEqual(new Set(themes), new Set(THEME_IDS));
});

test('the panel is 280 to 480 px wide and never more than 35 % of the window', () => {
  assert.equal(clampWidth(600, 1920), 480);
  assert.equal(clampWidth(200, 1920), 280);
  assert.equal(clampWidth(480, 1000), 350);
  assert.equal(clampWidth(480, 600), 280);
});

test('under 1100 px the panel covers the stage instead of pushing it', () => {
  assert.equal(overlays(1099), true);
  assert.equal(overlays(1100), false);
});

test('the open tool and width are remembered; anything unreadable opens Propriétés at 320', () => {
  const fallback = { tool: 'props', width: 320 };
  assert.deepEqual(readSide(null), fallback);
  assert.deepEqual(readSide('oops'), fallback);
  assert.deepEqual(readSide('{"tool":"nope","width":300}'), fallback);
  assert.deepEqual(readSide('{"tool":"themes","width":400}'), { tool: 'themes', width: 400 });
  assert.deepEqual(readSide('{"tool":null,"width":400}'), { tool: null, width: 400 });
});

test('arrow keys move through the type grid and stop at its edges', () => {
  assert.equal(gridMove(0, 'ArrowRight', 3, 11), 1);
  assert.equal(gridMove(1, 'ArrowDown', 3, 11), 4);
  assert.equal(gridMove(10, 'ArrowDown', 3, 11), 10);
  assert.equal(gridMove(0, 'ArrowUp', 3, 11), 0);
  assert.equal(gridMove(5, 'End', 3, 11), 10);
  assert.equal(gridMove(5, 'x', 3, 11), 5);
});

test('a wide panel shows themes in three columns', () => {
  assert.equal(themeColumns(419), 2);
  assert.equal(themeColumns(420), 3);
});

test('only types with their own settings get a titled block', () => {
  assert.equal(OWN_SETTINGS.has('true_false'), false);
  assert.equal(OWN_SETTINGS.has('pin'), true);
});
