import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipSrc, guessMediaType, youtubeEmbed, youtubeId, youtubeThumb } from '../../shared/media.ts';
import { validateQuiz } from '../../shared/validation.ts';

test('reads the video id from every common YouTube link shape', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=42'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://youtu.be/dQw4w9WgXcQ?si=abc'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://m.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://music.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
});

test('refuses links that only look like YouTube', () => {
  assert.equal(youtubeId('https://evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeId('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeId('https://www.youtube.com/watch?v=bad"id'), null);
  assert.equal(youtubeId('https://www.youtube.com/'), null);
  assert.equal(youtubeId('pas une adresse'), null);
});

test('builds a privacy-friendly embed that starts where asked', () => {
  const u = new URL(youtubeEmbed('dQw4w9WgXcQ', 42));
  assert.equal(u.origin, 'https://www.youtube-nocookie.com');
  assert.equal(u.pathname, '/embed/dQw4w9WgXcQ');
  assert.equal(u.searchParams.get('start'), '42');
  assert.equal(u.searchParams.get('autoplay'), '1');
  assert.equal(youtubeThumb('dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
});

test('guesses the kind of a pasted link from its address', () => {
  assert.equal(guessMediaType('https://youtu.be/dQw4w9WgXcQ'), 'youtube');
  assert.equal(guessMediaType('https://x.example/clip.MP4?x=1'), 'video');
  assert.equal(guessMediaType('/uploads/a.webm'), 'video');
  assert.equal(guessMediaType('https://x.example/son.mp3'), 'audio');
  assert.equal(guessMediaType('/uploads/b.m4a'), 'audio');
  assert.equal(guessMediaType('https://x.example/photo'), 'image');
});

const one = (media: unknown) => validateQuiz({ title: 'T', questions: [{ type: 'quiz', question: 'Q', options: ['a', 'b'], correct: [0], media }] });

test('an old image fills in the normal size and no start', () => {
  const r = one({ type: 'image', url: '/uploads/a.png' });
  assert.ok(r.ok);
  assert.deepEqual(r.quiz.questions[0]!.media, { type: 'image', url: '/uploads/a.png', size: 'normal', start: 0 });
});

test('accepts video, audio and YouTube with a size and a start', () => {
  for (const media of [
    { type: 'video', url: '/uploads/a.mp4', size: 'full', start: 12 },
    { type: 'audio', url: '/uploads/a.mp3', size: 'normal', start: 30 },
    { type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', size: 'large', start: 0 },
  ]) {
    const r = one(media);
    assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
    assert.deepEqual(r.quiz.questions[0]!.media, media);
  }
});

test('refuses a bad YouTube link, an unknown size or a negative start', () => {
  const paths = (media: unknown) => {
    const r = one(media);
    return r.ok ? [] : r.issues.map((i) => i.path);
  };
  assert.deepEqual(paths({ type: 'youtube', url: 'https://evil.example/watch?v=dQw4w9WgXcQ' }), ['questions.0.media.url']);
  assert.deepEqual(paths({ type: 'image', url: '/a.png', size: 'huge' }), ['questions.0.media.size']);
  assert.deepEqual(paths({ type: 'audio', url: '/a.mp3', start: -3 }), ['questions.0.media.start']);
  assert.deepEqual(paths({ type: 'gif', url: '/a.gif' }), ['questions.0.media.type']);
});

test('a clip that starts later gets a time fragment', () => {
  assert.equal(clipSrc('/uploads/a.mp3', 0), '/uploads/a.mp3');
  assert.equal(clipSrc('/uploads/a.mp3', 75), '/uploads/a.mp3#t=75');
  assert.equal(clipSrc('https://x.example/a.mp4#old', 5), 'https://x.example/a.mp4#t=5');
});
