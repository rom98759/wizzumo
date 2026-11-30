import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeQuestions } from '../../server/engine/game.ts';
import type { Question } from '../../shared/quiz.ts';
import { Q } from '../helpers/quizzes.ts';

const named = (labels: string[], keep: number[] = []): Question[] =>
  labels.map((l, i) => ({ ...Q.quiz(), question: l, ...(keep.includes(i) ? { keepPlace: true } : {}) }) as Question);
const names = (qs: Question[]) => qs.map((q) => ('question' in q ? q.question : q.title));

/** A deterministic sequence of random numbers in [0, 1). */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

test('without pinned slides the order is a shuffle of all of them', () => {
  const qs = named(['A', 'B', 'C', 'D', 'E']);
  const out = arrangeQuestions(qs, seeded(7));
  assert.deepEqual(names(out).slice().sort(), ['A', 'B', 'C', 'D', 'E']);
  assert.notDeepEqual(names(out), names(qs), 'a seed that moves something');
});

test('a pinned slide keeps its place, the others are shuffled among the free places', () => {
  const qs = named(['Intro', 'B', 'C', 'D', 'Fin'], [0, 4]);
  for (let seed = 1; seed <= 30; seed++) {
    const out = names(arrangeQuestions(qs, seeded(seed)));
    assert.equal(out[0], 'Intro', `seed ${seed}`);
    assert.equal(out[4], 'Fin', `seed ${seed}`);
    assert.deepEqual(out.slice(1, 4).slice().sort(), ['B', 'C', 'D']);
  }
});

test('pinned slides in the middle stay put too', () => {
  const qs = named(['A', 'Pause', 'C', 'D'], [1]);
  for (let seed = 1; seed <= 20; seed++) assert.equal(names(arrangeQuestions(qs, seeded(seed)))[1], 'Pause');
});

test('when every slide is pinned nothing moves', () => {
  const qs = named(['A', 'B', 'C'], [0, 1, 2]);
  assert.deepEqual(names(arrangeQuestions(qs, seeded(3))), ['A', 'B', 'C']);
});

test('arranging never loses or duplicates a slide and does not change the input', () => {
  const qs = named(['A', 'B', 'C', 'D', 'E', 'F'], [2]);
  const before = names(qs);
  const out = arrangeQuestions(qs, seeded(11));
  assert.deepEqual(names(qs), before);
  assert.deepEqual(names(out).slice().sort(), before.slice().sort());
});
