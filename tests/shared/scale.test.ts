import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleStats, scaleValues, tallyScale } from '../../shared/scale.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { isScored } from '../../shared/scoring.ts';

test('a scale question is 1 to 5 by default, with optional words at both ends, and never scored', () => {
  const r = validateQuiz({ title: 'T', questions: [{ type: 'scale', question: 'Tu aimes ?' }] });
  assert.ok(r.ok);
  const q = r.quiz.questions[0]!;
  assert.ok(q.type === 'scale');
  assert.deepEqual([q.scale, q.low, q.high], ['1-5', '', '']);
  assert.equal(isScored(q), false);
  const nps = validateQuiz({ title: 'T', questions: [{ type: 'scale', question: 'Tu recommandes ?', scale: '0-10', low: 'Jamais', high: 'Sans hésiter' }] });
  assert.ok(nps.ok);
  assert.equal(validateQuiz({ title: 'T', questions: [{ type: 'scale', question: '?', scale: '1-10' }] }).ok, false);
  assert.equal(validateQuiz({ title: 'T', questions: [{ type: 'scale', question: '?', low: 'x'.repeat(31) }] }).ok, false);
});

test('the values of each scale', () => {
  assert.deepEqual(scaleValues('1-5'), [1, 2, 3, 4, 5]);
  assert.deepEqual(scaleValues('0-10'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('votes are counted per value; anything off the scale is ignored', () => {
  assert.deepEqual(tallyScale('1-5', [4, 4, 5, 1, 9, 0, 2.5]), [1, 0, 0, 2, 1]);
});

test('1 to 5: the average to one decimal and the most given value', () => {
  assert.deepEqual(scaleStats('1-5', [1, 2, 5, 9, 7]), { voters: 24, average: 3.8, top: 4, nps: null });
});

test('0 to 10: the net promoter score (promoters 9-10 minus detractors 0-6, in % of voters)', () => {
  assert.deepEqual(scaleStats('0-10', [0, 0, 1, 0, 1, 1, 2, 3, 4, 5, 7]), {
    voters: 24,
    average: 8,
    top: 10,
    nps: { score: 29, promoters: 12, passives: 7, detractors: 5 },
  });
});

test('nobody voted: no average, no top value, no score', () => {
  assert.deepEqual(scaleStats('0-10', Array(11).fill(0)), { voters: 0, average: null, top: null, nps: null });
});

test('a tie for the most given value has no single top value', () => {
  assert.equal(scaleStats('1-5', [0, 3, 0, 3, 0]).top, null);
});
