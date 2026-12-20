import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIT, fitLevel, longest, questionFit } from '../../web/src/ui/fit.ts';

test('longer text gets a smaller size level, short text keeps the largest', () => {
  assert.equal(fitLevel('Capitale de l’Italie ?', FIT.tvQuestion), 0);
  assert.equal(fitLevel('x'.repeat(80), FIT.tvQuestion), 1);
  assert.equal(fitLevel('x'.repeat(130), FIT.tvQuestion), 2);
  assert.equal(fitLevel('x'.repeat(200), FIT.tvQuestion), 3);
});

test('answers are sized by the longest one, so the tiles stay alike', () => {
  assert.equal(longest(['Courte', 'Une réponse très longue qui doit tenir dans sa tuile sans jamais déborder']), 73);
  assert.equal(fitLevel(longest(['Oui', 'Non']), FIT.tvAnswers), 0);
});

test('big numbers shrink to fit a phone', () => {
  assert.equal(fitLevel('1889', FIT.number), 0);
  assert.equal(fitLevel('68 000 000', FIT.number), 3);
});

test('with 5 or 6 answer tiles (three rows) the TV question is one step smaller, never below the smallest', () => {
  const q = 'Quel est le plus long fleuve qui traverse entièrement la France métropolitaine ?';
  assert.equal(questionFit(q, 4), fitLevel(q, FIT.tvQuestion));
  assert.equal(questionFit(q, 6), fitLevel(q, FIT.tvQuestion) + 1);
  assert.equal(questionFit('x'.repeat(200), 6), FIT.tvQuestion.length);
});

test('a long name on the podium gets smaller instead of taking a second line', () => {
  assert.equal(fitLevel('Ninon', FIT.podiumName), 0);
  assert.equal(fitLevel('Mounette 2010', FIT.podiumName), 1);
  assert.equal(fitLevel('Petit lutin rouge', FIT.podiumName), 2);
  assert.equal(fitLevel('princesse groingroin', FIT.podiumName), 3);
});
