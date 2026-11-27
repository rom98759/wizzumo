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
