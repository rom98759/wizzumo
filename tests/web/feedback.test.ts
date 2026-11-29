import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MyResult, PublicQuestion, Reveal } from '../../shared/protocol.ts';
import { correctText, resultTone, vibrationPattern } from '../../web/src/player/feedback.ts';

const r = (o: Partial<MyResult>): MyResult => ({ line: null, answered: true, accuracy: 1, points: 870, streak: 1, score: 870, rank: 1, ...o });
const quiz = { type: 'quiz', question: 'q', media: null, options: ['Sydney', 'Canberra'], multi: false } as PublicQuestion;
const poll = { type: 'poll', question: 'q', media: null, options: ['a', 'b'], multi: false } as PublicQuestion;
const slider = { type: 'slider', question: 'q', media: null, min: 0, max: 10, step: 1, unit: 'km' } as PublicQuestion;

test('resultTone covers poll, right, partial and missed', () => {
  assert.equal(resultTone(r({}), poll), 'neutral');
  assert.equal(resultTone(r({ accuracy: 1 }), quiz), 'ok');
  assert.equal(resultTone(r({ accuracy: 0.4 }), slider), 'partial');
  assert.equal(resultTone(r({ answered: false, accuracy: 0 }), quiz), 'ko');
  assert.equal(resultTone(r({ accuracy: 0 }), quiz), 'ko');
});

test('vibration patterns', () => {
  assert.deepEqual(vibrationPattern('ok'), [40]);
  assert.deepEqual(vibrationPattern('ko'), [80, 60, 80]);
  assert.deepEqual(vibrationPattern('neutral'), []);
});

test('correctText spells out the right answer', () => {
  const choice: Reveal = { kind: 'choice', correct: [1], counts: [0, 1], pickedBy: [[], []] };
  assert.equal(correctText(quiz, choice), 'Canberra');
  const sl: Reveal = { kind: 'slider', correct: 7, margin: 1, values: [] };
  assert.equal(correctText(slider, sl), '7 km');
  assert.equal(correctText(quiz, null), null);
});
