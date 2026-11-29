import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupWords } from '../../shared/cloud.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { isScored } from '../../shared/scoring.ts';

test('the same word typed differently counts once, under its most common (then first) spelling', () => {
  const words = groupWords([['Voix', 'Québec'], ['voix'], ['VOIX', 'quebec'], ['  Légende '], ['Québec']]);
  assert.deepEqual(words, [
    { text: 'Québec', count: 3 },
    { text: 'Voix', count: 3 },
    { text: 'Légende', count: 1 },
  ]);
});

test('ties keep alphabetical order, and the cloud keeps the 60 most cited words', () => {
  assert.deepEqual(groupWords([['b'], ['a']]).map((w) => w.text), ['a', 'b']);
  const many = Array.from({ length: 80 }, (_, i) => [`mot${i}`]);
  assert.equal(groupWords(many).length, 60);
});

test('a word cloud question takes 1 to 3 words per player and is never scored', () => {
  const r = validateQuiz({ title: 'T', questions: [{ type: 'word_cloud', question: 'Un mot ?' }] });
  assert.ok(r.ok);
  const q = r.quiz.questions[0]!;
  assert.equal(q.type === 'word_cloud' && q.maxWords, 3);
  assert.equal(isScored(q), false);
  const bad = validateQuiz({ title: 'T', questions: [{ type: 'word_cloud', question: 'Un mot ?', maxWords: 5 }] });
  assert.equal(bad.ok, false);
});
