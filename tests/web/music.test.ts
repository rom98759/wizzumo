import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentTrack, musicPlays } from '../../web/src/audio/music.ts';
import { TRACKS } from '../../shared/music.ts';

const media = (type: string) => ({ type, url: '/x', size: 'normal', start: 0 });
const q = (m: ReturnType<typeof media> | null) => ({ type: 'quiz', question: 'Q', media: m, options: ['a', 'b'], multi: false });
const music = { on: true, track: 0 };

test('the music plays through the game, and steps aside for a slide with its own sound', () => {
  assert.equal(musicPlays({ phase: 'lobby', muted: false, music }), true);
  assert.equal(musicPlays({ phase: 'answering', muted: false, music, question: q(null) } as never), true);
  assert.equal(musicPlays({ phase: 'answering', muted: false, music, question: q(media('image')) } as never), true, 'a picture is silent');
  for (const type of ['video', 'audio', 'youtube']) {
    assert.equal(musicPlays({ phase: 'reading', muted: false, music, question: q(media(type)) } as never), false, type);
    assert.equal(musicPlays({ phase: 'answering', muted: false, music, question: q(media(type)) } as never), false, type);
  }
  assert.equal(musicPlays({ phase: 'content', muted: false, music, slide: { media: media('video') } } as never), false);
  assert.equal(musicPlays({ phase: 'reveal', muted: false, music, question: q(media('audio')) } as never), true, 'back after the clip');
  assert.equal(musicPlays({ phase: 'podium', muted: true, music }), false, 'the TV sound button cuts it too');
});

test('the music switch only stops the music', () => {
  assert.equal(musicPlays({ phase: 'lobby', muted: false, music: { on: false, track: 0 } }), false);
  assert.equal(musicPlays({ phase: 'lobby', muted: false, music: { on: true, track: null } }), false);
});

test('every track has its file served from /music and a credit', () => {
  assert.equal(TRACKS.length, 18);
  for (const tr of TRACKS) {
    assert.match(tr.file, /^[a-z0-9-]+\.ogg$/);
    assert.ok(tr.title && tr.author);
  }
  assert.equal(currentTrack({ music: { on: true, track: 1 } }), TRACKS[1]);
  assert.equal(currentTrack({ music: { on: true, track: null } }), null);
});
