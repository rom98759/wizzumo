import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicPlays, nextTrack, shuffled } from '../../web/src/audio/music.ts';

const media = (type: string) => ({ type, url: '/x', size: 'normal', start: 0 });
const q = (m: ReturnType<typeof media> | null) => ({ type: 'quiz', question: 'Q', media: m, options: ['a', 'b'], multi: false });

test('the music plays through the game, and steps aside for a slide with its own sound', () => {
  assert.equal(musicPlays({ phase: 'lobby', muted: false }), true);
  assert.equal(musicPlays({ phase: 'answering', muted: false, question: q(null) } as never), true);
  assert.equal(musicPlays({ phase: 'answering', muted: false, question: q(media('image')) } as never), true, 'a picture is silent');
  for (const type of ['video', 'audio', 'youtube']) {
    assert.equal(musicPlays({ phase: 'reading', muted: false, question: q(media(type)) } as never), false, type);
    assert.equal(musicPlays({ phase: 'answering', muted: false, question: q(media(type)) } as never), false, type);
  }
  assert.equal(musicPlays({ phase: 'content', muted: false, slide: { media: media('video') } } as never), false);
  assert.equal(musicPlays({ phase: 'reveal', muted: false, question: q(media('audio')) } as never), true, 'back after the clip');
  assert.equal(musicPlays({ phase: 'podium', muted: true }), false, 'the TV sound button cuts it too');
});

test('the playlist is shuffled once, then plays round and round', () => {
  const order = shuffled(4, () => 0.5);
  assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
  assert.equal(nextTrack(0, 4), 1);
  assert.equal(nextTrack(3, 4), 0);
  assert.equal(nextTrack(0, 0), null);
});
