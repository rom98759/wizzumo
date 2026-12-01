import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS, BASES, EYES, EYE_CLEAR, HATS, HAT_CEILING, ITEMS, MONSTERS, dressedLayers, encodeDressed, layerBox, parseDressed, randomDressed } from '../../shared/dressed.ts';
import { avatarText } from '../../shared/doodle.ts';

test('a dressed avatar survives a round trip', () => {
  const look = { base: '1f43c', hat: '1f451', eyes: null, item: '1f339', disc: true };
  assert.equal(encodeDressed(look), '@1f43c.1f451.-.1f339.p');
  assert.deepEqual(parseDressed('@1f43c.1f451.-.1f339.p'), look);
  assert.deepEqual(parseDressed('@1f981.-.-.-.-'), { base: '1f981', hat: null, eyes: null, item: null, disc: false });
});

test('anything that is not an exact combination of known parts is refused', () => {
  for (const bad of ['', '@', '@1f43c', '@zzzz.-.-.-.p', '@1f43c.1f43c.-.-.p', '@1f43c.-.1f451.-.p', '@1f43c.-.-.1f451.p', '@1f43c.-.-.-.x', '@1f43c.-.-.-.p.-', '1f43c.-.-.-.p', '@1f43c.<img>.-.-.p', '@' + 'a'.repeat(60)]) {
    assert.equal(parseDressed(bad), null, bad);
  }
  assert.equal(parseDressed(42), null);
  assert.equal(parseDressed(undefined), null);
});

test('the lists have no duplicates and the base lists do not overlap', () => {
  for (const list of [ANIMALS, MONSTERS, HATS, EYES, ITEMS]) assert.equal(new Set(list).size, list.length);
  assert.equal(BASES.length, ANIMALS.length + MONSTERS.length);
  assert.equal(new Set(BASES).size, BASES.length);
});

test('plain-text lists show the animal itself', () => {
  assert.equal(avatarText('@1f43c.1f451.-.-.p'), '🐼');
  assert.equal(avatarText('🦊'), '🦊');
  assert.equal(avatarText('~BFFPP'), '🎨');
});

test('random looks are always valid and deterministic for a given source', () => {
  let n = 0.1;
  const rand = () => (n = (n * 9301 + 49297) % 233280 / 233280);
  for (let i = 0; i < 200; i++) assert.ok(parseDressed(encodeDressed(randomDressed(rand))));
  const a = randomDressed(() => 0.5);
  assert.deepEqual(a, randomDressed(() => 0.5));
});

test('every hat sits on every head: inside the frame, above the eyes, never past the top limit', () => {
  for (const base of BASES) {
    for (const hat of HATS) {
      const layers = dressedLayers({ base, hat, eyes: null, item: null, disc: false });
      const box = layerBox(layers[1]!);
      assert.ok(box.top >= HAT_CEILING - 0.001, `${hat} on ${base} rises to ${box.top}`);
      assert.ok(box.left >= -0.05 && box.right <= 1.05, `${hat} on ${base} leaves the sides: ${box.left}..${box.right}`);
      assert.ok(box.bottom < 0.62, `${hat} on ${base} comes down to ${box.bottom}`);
    }
  }
});

test('glasses and objects stay inside the frame on every head', () => {
  for (const base of BASES) {
    for (const eyes of EYES) {
      const box = layerBox(dressedLayers({ base, hat: null, eyes, item: null, disc: false })[1]!);
      assert.ok(box.left >= 0 && box.right <= 1 && box.top >= 0 && box.bottom <= 1, `${eyes} on ${base}`);
    }
    for (const item of ITEMS) {
      const box = layerBox(dressedLayers({ base, hat: null, eyes: null, item, disc: false })[1]!);
      assert.ok(box.right <= 1.2 && box.bottom <= 1.2 && box.left >= 0.4, `${item} on ${base}: ${JSON.stringify(box)}`);
    }
  }
});

test('with several accessories the order is base, glasses, hat, object', () => {
  const layers = dressedLayers({ base: '1f981', hat: '1f3a9', eyes: '1f576', item: '1f388', disc: true });
  assert.deepEqual(layers.map((l) => l.cp), ['1f981', '1f576', '1f3a9', '1f388']);
  assert.equal(EYE_CLEAR > 0, true);
});
