import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultsKey, resultsShown, stepResults } from '../../web/src/host/results.ts';

test('Space on the podium opens the results, then walks the questions and comes back to the grid', () => {
  assert.equal(resultsKey(' ', 'podium', 3), 'grid');
  assert.equal(resultsKey(' ', 'grid', 3), 0);
  assert.equal(resultsKey('ArrowRight', 0, 3), 1);
  assert.equal(resultsKey(' ', 2, 3), 'grid', 'after the last question');
  assert.equal(resultsKey('ArrowLeft', 1, 3), 0);
  assert.equal(resultsKey('ArrowLeft', 0, 3), 'grid');
});

test('Escape steps back: question → grid → podium', () => {
  assert.equal(resultsKey('Escape', 1, 3), 'grid');
  assert.equal(resultsKey('Escape', 'grid', 3), 'podium');
  assert.equal(resultsKey('Escape', 'podium', 3), null);
  assert.equal(resultsKey('x', 'grid', 3), null);
});

test('a game without graded questions has no results to open', () => {
  assert.equal(resultsKey(' ', 'podium', 0), null);
  assert.equal(stepResults('grid', 1, 0), null);
});

test('what is shown is read from the view', () => {
  assert.equal(resultsShown(null), 'podium');
  assert.equal(resultsShown({ focus: null }), 'grid');
  assert.equal(resultsShown({ focus: { question: 2 } }), 2);
});

test('answers read as one line', async () => {
  const { shownText } = await import('../../web/src/host/results.ts');
  const fmt = (n: number) => String(n);
  assert.equal(shownText({ kind: 'choice', labels: ['Rome', 'Nice'] }, fmt), 'Rome · Nice');
  assert.equal(shownText({ kind: 'value', value: 42, unit: 'km' }, fmt), '42 km');
  assert.equal(shownText({ kind: 'text', text: 'koala' }, fmt), '« koala »');
  assert.equal(shownText({ kind: 'order', labels: ['a', 'b'] }, fmt), 'a → b');
});

test('many answers are grouped by what was answered, right first, then the most common', async () => {
  const { groupAnswers } = await import('../../web/src/host/results.ts');
  const a = (name: string, answer: string | null, cell: 'right' | 'wrong' | 'none') =>
    ({ id: name, name, avatar: '🐱', answer: answer === null ? null : { kind: 'choice' as const, labels: [answer] }, cell, elapsedMs: null, points: 0 });
  const groups = groupAnswers([a('Léa', 'Dauphin', 'wrong'), a('Tom', 'Koala', 'right'), a('Zoé', 'Dauphin', 'wrong'), a('Max', null, 'none'), a('Inès', 'Chat', 'wrong')], String);
  assert.deepEqual(groups.map((g) => [g.text, g.cell, g.names]), [
    ['Koala', 'right', ['Tom']],
    ['Dauphin', 'wrong', ['Léa', 'Zoé']],
    ['Chat', 'wrong', ['Inès']],
    [null, 'none', ['Max']],
  ]);
});
