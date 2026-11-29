import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipSrc, guessMediaType, mediaLayout, youtubeEmbed, youtubeId, youtubeThumb } from '../../shared/media.ts';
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
  // a browser only starts a video by itself when it is muted; the sound comes back once the page has had a touch or a key
  assert.equal(u.searchParams.get('mute'), '1');
  // no title, no controls, no suggestions: the slide is the interface
  for (const [k, v] of Object.entries({ controls: '0', modestbranding: '1', iv_load_policy: '3', fs: '0', disablekb: '1', rel: '0' })) assert.equal(u.searchParams.get(k), v, k);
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

test('an old image is placed automatically, with no start', () => {
  const r = one({ type: 'image', url: '/uploads/a.png' });
  assert.ok(r.ok);
  assert.deepEqual(r.quiz.questions[0]!.media, { type: 'image', url: '/uploads/a.png', place: 'auto', start: 0 });
});

test('accepts video, audio and YouTube with a place and a start', () => {
  for (const media of [
    { type: 'video', url: '/uploads/a.mp4', place: 'full', start: 12 },
    { type: 'audio', url: '/uploads/a.mp3', place: 'auto', start: 30 },
    { type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', place: 'left', start: 0 },
    { type: 'image', url: '/a.png', place: 'right', start: 0 },
    { type: 'image', url: '/a.png', place: 'top', start: 0 },
  ]) {
    const r = one(media);
    assert.ok(r.ok, JSON.stringify(!r.ok && r.issues));
    assert.deepEqual(r.quiz.questions[0]!.media, media);
  }
});

test('the old sizes still load: full stays behind the slide, the others become automatic', () => {
  const place = (size: string) => {
    const r = one({ type: 'image', url: '/a.png', size });
    assert.ok(r.ok);
    return r.quiz.questions[0]!.media!.place;
  };
  assert.equal(place('full'), 'full');
  assert.equal(place('large'), 'auto');
  assert.equal(place('normal'), 'auto');
});

const bare = { tiles: 0, longText: false };
const four = { tiles: 4, longText: false };

test('auto: a wide media goes above a short question, a tall one beside it', () => {
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 1280 / 808, bare), 'top');
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 1280 / 2038, bare), 'right');
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 1, bare), 'right', 'a square is easier to read beside');
  assert.equal(mediaLayout({ type: 'youtube', place: 'auto' }, 16 / 9, bare), 'top');
  assert.equal(mediaLayout({ type: 'video', place: 'auto' }, 9 / 16, bare), 'right', 'a phone video');
});

test('auto: answer tiles or a long text push the media beside, where it stays big', () => {
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 1280 / 808, four), 'right');
  assert.equal(mediaLayout({ type: 'youtube', place: 'auto' }, 16 / 9, { tiles: 2, longText: false }), 'right');
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 1280 / 808, { tiles: 0, longText: true }), 'right');
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, 3, four), 'top', 'a panorama keeps the full width');
  assert.equal(mediaLayout({ type: 'image', place: 'auto' }, null, four), 'right', 'decided before the picture loads');
});

test('a chosen place wins, except a sound which is only a small player', () => {
  assert.equal(mediaLayout({ type: 'image', place: 'left' }, 2, bare), 'left');
  assert.equal(mediaLayout({ type: 'image', place: 'top' }, 0.5, four), 'top');
  assert.equal(mediaLayout({ type: 'youtube', place: 'full' }, null, bare), 'full');
  assert.equal(mediaLayout({ type: 'audio', place: 'left' }, null, bare), 'top');
  assert.equal(mediaLayout({ type: 'audio', place: 'full' }, null, four), 'top');
});

test('refuses a bad YouTube link, an unknown place or a negative start', () => {
  const paths = (media: unknown) => {
    const r = one(media);
    return r.ok ? [] : r.issues.map((i) => i.path);
  };
  assert.deepEqual(paths({ type: 'youtube', url: 'https://evil.example/watch?v=dQw4w9WgXcQ' }), ['questions.0.media.url']);
  assert.deepEqual(paths({ type: 'image', url: '/a.png', place: 'middle' }), ['questions.0.media.place']);
  assert.deepEqual(paths({ type: 'audio', url: '/a.mp3', start: -3 }), ['questions.0.media.start']);
  assert.deepEqual(paths({ type: 'gif', url: '/a.gif' }), ['questions.0.media.type']);
});

test('a clip that starts later gets a time fragment', () => {
  assert.equal(clipSrc('/uploads/a.mp3', 0), '/uploads/a.mp3');
  assert.equal(clipSrc('/uploads/a.mp3', 75), '/uploads/a.mp3#t=75');
  assert.equal(clipSrc('https://x.example/a.mp4#old', 5), 'https://x.example/a.mp4#t=5');
});
