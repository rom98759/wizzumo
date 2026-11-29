import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutCloud, CLOUD_W } from '../../web/src/host/cloud.ts';

// a rough monospace font: each letter 0.6 of the font size
const measure = (text: string, size: number) => text.length * size * 0.6;
const words = [
  { text: 'Voix', count: 9 }, { text: 'Légende', count: 5 }, { text: 'Puissante', count: 3 }, { text: 'Icône', count: 3 },
  { text: 'Diva', count: 2 }, { text: 'Québec', count: 2 }, { text: 'Titanic', count: 2 }, { text: 'Émotion', count: 1 },
  { text: 'Las Vegas', count: 1 }, { text: 'Courage', count: 1 }, { text: 'Généreuse', count: 1 },
];
const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

test('the most cited word is the biggest and sits in the middle', () => {
  const out = layoutCloud(words, 16 / 9, measure);
  const voix = out.find((w) => w.text === 'Voix')!;
  assert.ok(out.every((w) => w.size <= voix.size));
  assert.ok(Math.abs(voix.x - CLOUD_W / 2) < 1 && Math.abs(voix.y - CLOUD_W / (16 / 9) / 2) < 1);
});

test('every word is placed inside the box and none overlaps another', () => {
  const out = layoutCloud(words, 16 / 9, measure);
  assert.equal(out.length, words.length);
  const h = CLOUD_W / (16 / 9);
  for (const w of out) {
    assert.ok(w.x - w.w / 2 >= 0 && w.x + w.w / 2 <= CLOUD_W, `${w.text} inside horizontally`);
    assert.ok(w.y - w.h / 2 >= 0 && w.y + w.h / 2 <= h, `${w.text} inside vertically`);
  }
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) assert.equal(overlap(out[i]!, out[j]!), false, `${out[i]!.text} / ${out[j]!.text}`);
});

test('a full cloud (60 everyday words) shrinks until every word fits; an empty one is empty', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ text: ['Voix', 'Légende', 'Puissante', 'Québec', 'Généreuse'][i % 5]! + i, count: 60 - i }));
  assert.equal(layoutCloud(many, 16 / 9, measure).length, 60);
  assert.deepEqual(layoutCloud([], 16 / 9, measure), []);
});

test('words too long to all fit: the most cited stay, without overlapping', () => {
  const long = Array.from({ length: 60 }, (_, i) => ({ text: `mot-numéro-${i}`, count: 60 - i }));
  const out = layoutCloud(long, 16 / 9, measure);
  assert.ok(out.length >= 50, `${out.length} kept`);
  assert.equal(out[0]!.text, 'mot-numéro-0');
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) assert.equal(overlap(out[i]!, out[j]!), false);
});
