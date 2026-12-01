import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOODLE_WIDTHS, MAX_DOODLE_CHARS, MAX_DOODLE_STROKES, doodlePaths, encodeDoodle, fitDoodle, isDoodle, parseDoodle } from '../../shared/doodle.ts';
import { avatarText } from '../../shared/dressed.ts';

const smile = [
  { c: 1, pts: [[10, 10], [30, 10], [30, 30]] as [number, number][] },
  { c: 4, pts: [[20, 20]] as [number, number][] },
];

test('a drawing survives encode then parse', () => {
  const s = encodeDoodle(smile);
  assert.ok(s.startsWith('~'));
  assert.deepEqual(parseDoodle(s), smile.map((st) => ({ ...st, w: 0 })));
  assert.ok(isDoodle(s));
});

test('emoji and junk are not drawings', () => {
  for (const s of ['🦊', '', '~', 'hello', '~|', '~9', '~1A', '~1AA|']) assert.equal(isDoodle(s), false, s);
});

test('parse rejects a colour outside the palette, too many strokes, or too long a string', () => {
  assert.equal(parseDoodle('~zAA'), null);
  const many = '~' + Array.from({ length: MAX_DOODLE_STROKES + 1 }, () => '0AA').join('|');
  assert.equal(parseDoodle(many), null);
  const long = '~0' + 'AA'.repeat(MAX_DOODLE_CHARS);
  assert.equal(parseDoodle(long), null);
});

test('parse rejects characters outside the alphabet and non-strings', () => {
  assert.equal(parseDoodle('~0A<'), null);
  assert.equal(parseDoodle(null as unknown as string), null);
});

test('doodlePaths gives a visible dot for a one-point stroke', () => {
  const p = doodlePaths(smile);
  assert.equal(p.length, 2);
  assert.match(p[0]!.d, /^M10 10L30 10L30 30$/);
  assert.match(p[1]!.d, /^M20 20h0$/);
});

test('fitDoodle quantises 0..1 points and drops repeated ones', () => {
  const s = fitDoodle([{ c: 0, pts: [[0, 0], [0.001, 0.001], [1, 1]] }]);
  assert.deepEqual(parseDoodle(s!), [{ c: 0, w: 0, pts: [[0, 0], [63, 63]] }]);
});

test('fitDoodle simplifies a long wobbly line to fit the size limit', () => {
  const pts: [number, number][] = Array.from({ length: 2000 }, (_, i) => [i / 2000, 0.5 + 0.2 * Math.sin(i / 7)]);
  const s = fitDoodle([{ c: 2, pts }]);
  assert.ok(s && s.length <= MAX_DOODLE_CHARS);
  assert.ok(parseDoodle(s));
});

test('fitDoodle refuses an empty drawing', () => {
  assert.equal(fitDoodle([]), null);
  assert.equal(fitDoodle([{ c: 0, pts: [] }]), null);
});

test('avatarText keeps an emoji and names a drawing with a palette emoji', () => {
  assert.equal(avatarText('🦊'), '🦊');
  assert.equal(avatarText(encodeDoodle(smile)), '🎨');
});

test('a stroke keeps its width, and an old drawing without widths reads as the first width', () => {
  const thick = encodeDoodle([{ c: 2, w: 2, pts: [[1, 1], [9, 9]] }]);
  const back = parseDoodle(thick)!;
  assert.equal(back[0]!.c, 2);
  assert.equal(back[0]!.w, 2);
  assert.deepEqual(doodlePaths(back).map((p) => p.width), [DOODLE_WIDTHS[2]]);
  const old = parseDoodle('~BAAFF')!;
  assert.equal(old[0]!.w, 0);
  assert.equal(parseDoodle('~' + 'A'.repeat(1) + 'AA')!.length, 1);
  assert.equal(parseDoodle('~_AAFF'), null, 'a width index past the last one is refused');
  const fitted = parseDoodle(fitDoodle([{ c: 1, w: 1, pts: [[0, 0], [1, 1]] }])!)!;
  assert.equal(fitted[0]!.w, 1);
});
