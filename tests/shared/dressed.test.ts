import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { encodeDoodle } from '../../shared/doodle.ts';
import path from 'node:path';
import { ANIMALS, BASES, FACES, HATS, MONSTERS, NECKS, avatarText, dressedLayers, encodeDressed, parseDressed, partSrc, randomDressed } from '../../shared/dressed.ts';

const DIR = path.resolve(import.meta.dirname, '../../web/public/avatars');

test('a dressed character survives a round trip', () => {
  const look = { base: 'panda', hat: 'crown', face: null, neck: 'bow', disc: true, ink: null };
  assert.equal(encodeDressed(look), '@panda.crown.-.bow.p');
  assert.deepEqual(parseDressed('@panda.crown.-.bow.p'), look);
  assert.deepEqual(parseDressed('@bear.-.-.-.-'), { base: 'bear', hat: null, face: null, neck: null, disc: false, ink: null });
});

test('anything that is not an exact combination of known parts is refused', () => {
  for (const bad of ['', '@', '@bear', '@nope.-.-.-.p', '@bear.bear.-.-.p', '@bear.-.crown.-.p', '@bear.-.-.crown.-.p', '@bear.-.-.-.x', '@bear.-.-.-.p.-', 'bear.-.-.-.p', '@bear.<img>.-.-.p', '@' + 'a'.repeat(80), '@bear.crown.-.-']) {
    assert.equal(parseDressed(bad), null, bad);
  }
  assert.equal(parseDressed(42), null);
  assert.equal(parseDressed(undefined), null);
});

test('the lists have no duplicates and the base lists do not overlap', () => {
  for (const list of [ANIMALS, MONSTERS, HATS, FACES, NECKS]) assert.equal(new Set(list).size, list.length);
  assert.equal(new Set(BASES).size, ANIMALS.length + MONSTERS.length);
});

test('every part has its picture, drawn on the shared canvas, with nothing active inside', () => {
  const parts: [string, readonly string[]][] = [['base', BASES], ['hat', HATS], ['face', FACES], ['neck', NECKS]];
  for (const [kind, ids] of parts) {
    for (const id of ids) {
      const file = path.join(DIR, `${kind}-${id}.svg`);
      assert.ok(fs.existsSync(file), `${kind}-${id}.svg is missing`);
      const svg = fs.readFileSync(file, 'utf8');
      assert.match(svg, /^<svg [^>]*viewBox="-8 -12 216 216"/, `${kind}-${id} is not on the shared canvas`);
      assert.doesNotMatch(svg, /<script|<image|href=|onload|<foreignObject/i, `${kind}-${id} carries something active`);
      assert.ok(svg.length < 6000, `${kind}-${id} is heavy: ${svg.length}`);
    }
  }
  // and no picture is left over that nothing can pick
  const known = new Set([...BASES.map((i) => `base-${i}.svg`), ...HATS.map((i) => `hat-${i}.svg`), ...FACES.map((i) => `face-${i}.svg`), ...NECKS.map((i) => `neck-${i}.svg`)]);
  for (const f of fs.readdirSync(DIR)) assert.ok(known.has(f), `${f} is not a part`);
});

test('layers stack from back to front: base, neck, face, hat', () => {
  assert.deepEqual(dressedLayers({ base: 'fox', hat: 'top', face: 'shades', neck: 'scarf', disc: true, ink: null }), ['/avatars/base-fox.svg', '/avatars/neck-scarf.svg', '/avatars/face-shades.svg', '/avatars/hat-top.svg']);
  assert.deepEqual(dressedLayers({ base: 'imp', hat: null, face: null, neck: null, disc: false, ink: null }), ['/avatars/base-imp.svg']);
  assert.equal(partSrc('hat', 'party'), '/avatars/hat-party.svg');
});

test('plain-text lists show the animal itself', () => {
  assert.equal(avatarText('@panda.crown.-.-.p'), '🐼');
  assert.equal(avatarText('🦊'), '🦊');
  assert.equal(avatarText('~BFFPP'), '🎨');
});

test('random looks are always valid, with accessories sometimes and not always', () => {
  let a = 12345;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hats = new Set<string | null>();
  for (let i = 0; i < 300; i++) {
    const look = randomDressed(rand);
    assert.ok(parseDressed(encodeDressed(look)));
    hats.add(look.hat);
  }
  assert.ok(hats.has(null) && hats.size > 5);
  assert.deepEqual(randomDressed(() => 0.5), randomDressed(() => 0.5));
});

test('a drawing can ride over the character, and only a real drawing', () => {
  const ink = encodeDoodle([{ c: 1, w: 2, pts: [[5, 5], [20, 30]] }]);
  const avatar = `@panda.crown.-.bow.p${ink}`;
  const look = parseDressed(avatar)!;
  assert.equal(look.ink, ink);
  assert.equal(encodeDressed(look), avatar);
  assert.equal(avatarText(avatar), '🐼');
  for (const bad of ['@panda.-.-.-.p~', '@panda.-.-.-.p~zz', `@panda.-.-.-.p${ink}${ink}`]) assert.equal(parseDressed(bad), null, bad);
});
