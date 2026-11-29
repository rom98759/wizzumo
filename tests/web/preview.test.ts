import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewSteps, stepAt } from '../../web/src/admin/preview.ts';
import type { Quiz } from '../../shared/quiz.ts';

const media = null;
const quiz = {
  title: 'Céline',
  theme: 'kermesse',
  shuffleQuestions: false,
  questions: [
    { type: 'content', title: 'Bienvenue', body: '', media },
    { type: 'quiz', question: 'Son mari ?', options: ['Garou', 'René'], correct: [1], shuffleAnswers: true, media, timeLimit: 20, readTime: 3, points: 1 },
    { type: 'poll', question: 'Ta préférée ?', options: ['A', 'B', 'C'], allowMultiple: false, media, timeLimit: 20, readTime: 0, points: 1 },
    { type: 'slider', question: 'Année ?', min: 1940, max: 2000, step: 1, correct: 1968, margin: 2, unit: '', media, timeLimit: 30, readTime: 0, points: 1 },
  ],
} as unknown as Quiz;

test('every question shows as in a game: the question with its answers, then its correction', () => {
  const steps = previewSteps(quiz);
  assert.deepEqual(steps.map((s) => [s.slide, s.view.phase]), [
    [0, 'content'],
    [1, 'answering'],
    [1, 'reveal'],
    [2, 'answering'],
    [2, 'reveal'],
    [3, 'answering'],
    [3, 'reveal'],
  ]);
  const reveal = steps[2]!.view;
  assert.ok(reveal.phase === 'reveal');
  assert.deepEqual(reveal.reveal, { kind: 'choice', correct: [1], counts: [0, 0], pickedBy: [[], []] });
  assert.equal(reveal.question.type === 'quiz' && reveal.question.options[1], 'René', 'answers keep the quiz order, no shuffling');
  const answering = steps[5]!.view;
  assert.ok(answering.phase === 'answering');
  assert.equal(answering.remainingMs, 30_000);
  assert.deepEqual(answering.progress, { index: 3, total: 4 });
});

test('the preview opens on the slide selected in the editor', () => {
  const steps = previewSteps(quiz);
  assert.equal(stepAt(steps, 2), 3);
  assert.equal(stepAt(steps, 0), 0);
  assert.equal(stepAt(steps, 99), 0);
});
