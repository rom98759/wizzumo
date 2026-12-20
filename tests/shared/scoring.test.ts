import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accuracy, answeredElapsedMs, isScored, normalizeText, points } from '../../shared/scoring.ts';
import type { Question } from '../../shared/quiz.ts';

const base = { question: 'Q', media: null, timeLimit: 20, readTime: 0, points: 1 as const };

test('choice multi requires exact set', () => {
  const q: Question = { ...base, type: 'quiz', options: ['a', 'b', 'c'], correct: [0, 2], shuffleAnswers: false };
  assert.equal(accuracy(q, { choices: [2, 0] }), 1);
  assert.equal(accuracy(q, { choices: [0] }), 0);
  assert.equal(accuracy(q, { choices: [0, 1, 2] }), 0);
});

test('true false compares the single choice', () => {
  const q: Question = { ...base, type: 'true_false', correct: 1 };
  assert.equal(accuracy(q, { choices: [1] }), 1);
  assert.equal(accuracy(q, { choices: [0] }), 0);
});

test('open normalizes accents case and spaces', () => {
  const q: Question = { ...base, type: 'open', accepted: ['Élysée'] };
  assert.equal(accuracy(q, { text: '  elysee ' }), 1);
  assert.equal(accuracy(q, { text: 'louvre' }), 0);
  assert.equal(normalizeText("  L'Élysée,   Paris! "), 'l elysee paris');
});

test('open ignores ligatures, hyphens and spacing', () => {
  const q: Question = { ...base, type: 'open', accepted: ['Coca-Cola', 'œuf', 'Ex æquo'] };
  assert.equal(accuracy(q, { text: 'cocacola' }), 1);
  assert.equal(accuracy(q, { text: 'Coca Cola' }), 1);
  assert.equal(accuracy(q, { text: 'oeuf' }), 1);
  assert.equal(accuracy(q, { text: 'ex aequo' }), 1);
});

test('open forgives a typo in a long enough word, never in a short one or a number', () => {
  const q: Question = { ...base, type: 'open', accepted: ['Napoléon', 'Constantinople', 'Rome', '1515'] };
  assert.equal(accuracy(q, { text: 'napoleom' }), 1, 'one typo in 8 letters');
  assert.equal(accuracy(q, { text: 'napolion' }), 1);
  assert.equal(accuracy(q, { text: 'naplom' }), 0, 'two typos in 8 letters');
  assert.equal(accuracy(q, { text: 'constantinoble' }), 1);
  assert.equal(accuracy(q, { text: 'konstantinoble' }), 1, 'two typos in 14 letters');
  assert.equal(accuracy(q, { text: 'rose' }), 0, 'short words must be exact');
  assert.equal(accuracy(q, { text: '1514' }), 0, 'numbers must be exact');
});

test('an answer made only of emoji or symbols can be right', () => {
  const q: Question = { ...base, type: 'open', accepted: ['🐸', '¯\\_(ツ)_/¯', '?!'] };
  assert.equal(accuracy(q, { text: ' 🐸 ' }), 1);
  assert.equal(accuracy(q, { text: '🐍' }), 0);
  assert.equal(accuracy(q, { text: '?!' }), 1);
  assert.equal(accuracy(q, { text: '!?' }), 0);
  assert.equal(accuracy(q, { text: '' }), 0);
});

test('slider: full points within the margin, then fewer down to nothing at twice the margin', () => {
  const q: Question = { ...base, type: 'slider', min: 0, max: 100, step: 1, correct: 50, margin: 10, unit: '', strict: false };
  assert.equal(accuracy(q, { value: 50 }), 1);
  assert.equal(accuracy(q, { value: 55 }), 1);
  assert.equal(accuracy(q, { value: 40 }), 1);
  assert.equal(accuracy(q, { value: 65 }), 0.5);
  assert.equal(accuracy(q, { value: 35 }), 0.5);
  assert.equal(accuracy(q, { value: 70 }), 0);
  assert.equal(accuracy(q, { value: 90 }), 0);
});

test('slider: the edge of the margin counts despite decimal steps', () => {
  const q: Question = { ...base, type: 'slider', min: 0, max: 2, step: 0.01, correct: 0.58, margin: 0.04, unit: '€', strict: false };
  assert.equal(accuracy(q, { value: 0.62 }), 1);
  assert.equal(accuracy(q, { value: 0.54 }), 1);
  const vettel: Question = { ...base, type: 'slider', min: 15, max: 40, step: 1, correct: 23, margin: 1, unit: 'ans', strict: false };
  assert.equal(accuracy(vettel, { value: 22 }), 1);
  assert.equal(accuracy(vettel, { value: 21 }), 0);
});

test('strict slider: all or nothing around the margin', () => {
  const q: Question = { ...base, type: 'slider', min: 0, max: 100, step: 1, correct: 50, margin: 10, unit: '', strict: true };
  assert.equal(accuracy(q, { value: 60 }), 1);
  assert.equal(accuracy(q, { value: 61 }), 0);
});

test('slider with zero margin needs the exact value', () => {
  const q: Question = { ...base, type: 'slider', min: 0, max: 10, step: 1, correct: 5, margin: 0, unit: '', strict: false };
  assert.equal(accuracy(q, { value: 5 }), 1);
  assert.equal(accuracy(q, { value: 6 }), 0);
});

test('order: all or nothing by default', () => {
  const q: Question = { ...base, type: 'order', items: ['a', 'b', 'c'], partial: false };
  assert.equal(accuracy(q, { order: [0, 1, 2] }), 1);
  assert.equal(accuracy(q, { order: [1, 0, 2] }), 0);
  assert.equal(accuracy(q, { order: [0, 1] }), 0);
});

test('order with partial points: a share for each item in its place', () => {
  const q: Question = { ...base, type: 'order', items: ['a', 'b', 'c', 'd', 'e'], partial: true };
  assert.equal(accuracy(q, { order: [0, 1, 2, 3, 4] }), 1);
  assert.equal(accuracy(q, { order: [1, 0, 2, 3, 4] }), 0.6);
  assert.equal(accuracy(q, { order: [4, 3, 2, 1, 0] }), 0.2);
  assert.equal(accuracy(q, { order: [1, 2, 3, 4, 0] }), 0);
  assert.equal(accuracy(q, { order: [0, 1] }), 0);
});

test('latency compensation is capped low enough that a slow ping reply cannot buy time', () => {
  assert.equal(answeredElapsedMs({ openedAt: 0, receivedAt: 3000, rttMs: 120 }), 2880);
  assert.equal(answeredElapsedMs({ openedAt: 0, receivedAt: 3000, rttMs: 400 }), 2700);
  assert.equal(answeredElapsedMs({ openedAt: 0, receivedAt: 3000, rttMs: 5000 }), 2700);
  assert.equal(answeredElapsedMs({ openedAt: 0, receivedAt: 100, rttMs: 400 }), 0);
});

test('points formula', () => {
  assert.equal(points({ accuracy: 1, elapsedMs: 0, timeLimitMs: 20_000, multiplier: 1 }), 1000);
  assert.equal(points({ accuracy: 1, elapsedMs: 20_000, timeLimitMs: 20_000, multiplier: 1 }), 500);
  assert.equal(points({ accuracy: 1, elapsedMs: 10_000, timeLimitMs: 20_000, multiplier: 2 }), 1500);
  assert.equal(points({ accuracy: 0.5, elapsedMs: 0, timeLimitMs: 20_000, multiplier: 1 }), 500);
  assert.equal(points({ accuracy: 1, elapsedMs: 0, timeLimitMs: 20_000, multiplier: 0 }), 0);
  assert.equal(points({ accuracy: 0, elapsedMs: 0, timeLimitMs: 20_000, multiplier: 1 }), 0);
});

test('wrong answer shape scores 0', () => {
  const q: Question = { ...base, type: 'quiz', options: ['a', 'b'], correct: [0], shuffleAnswers: false };
  assert.equal(accuracy(q, { text: 'x' }), 0);
  assert.equal(accuracy(q, { choices: [0.5] }), 0);
});

test('poll and content are not scored', () => {
  assert.equal(isScored({ ...base, type: 'poll', options: ['a', 'b'], allowMultiple: false }), false);
  assert.equal(isScored({ type: 'content', title: 't', body: '', media: null }), false);
  assert.equal(isScored({ ...base, type: 'order', items: ['a', 'b', 'c'], partial: false }), true);
});
