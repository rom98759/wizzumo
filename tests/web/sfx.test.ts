import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SFX } from '../../web/src/audio/sfx.ts';

test('every sound note stays in a safe, audible range', () => {
  const names = Object.keys(SFX);
  for (const n of ['tick', 'tension', 'correct', 'wrong', 'overtake', 'fanfare', 'join']) assert.ok(names.includes(n), n);
  for (const [name, notes] of Object.entries(SFX)) {
    assert.ok(notes.length > 0, name);
    for (const note of notes) {
      assert.ok(note.at >= 0 && note.dur > 0, name);
      assert.ok(note.gain > 0 && note.gain <= 0.3, name);
      assert.ok(note.freq >= 20 && note.freq <= 5000, name);
    }
  }
});

test('every recorded sound is shipped with the app and played softer than full scale', async () => {
  const { SAMPLES } = await import('../../web/src/audio/sfx.ts');
  const fs = await import('node:fs');
  for (const [name, s] of Object.entries(SAMPLES)) {
    assert.ok(fs.existsSync(`web/public${s!.url}`), `${name}: web/public${s!.url}`);
    assert.ok(s!.gain > 0 && s!.gain <= 1, name);
  }
});
