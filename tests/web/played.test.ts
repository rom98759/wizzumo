import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerGroups, opinionBars, successRate } from '../../web/src/admin/played.ts';
import type { ResultsAnswer, ResultsQuestion } from '../../shared/protocol.ts';

const fmt = (n: number) => String(n);
const ans = (id: string, answer: ResultsAnswer['answer'], cell: ResultsAnswer['cell'], elapsedMs: number | null = 1000): ResultsAnswer => ({ id, name: id, avatar: '🐱', answer, cell, elapsedMs, points: cell === 'right' ? 900 : 0 });
const choice = (label: string) => ({ kind: 'choice' as const, labels: [label] });

test('players are grouped by the answer they gave, the right one first, then the most given', () => {
  const groups = answerGroups(
    [ans('Karim', choice('La Russie'), 'wrong'), ans('Léa', choice('La France'), 'right'), ans('Théo', choice('La Russie'), 'wrong'), ans('Sam', choice('La Chine'), 'wrong'), ans('Zoé', null, 'none', null)],
    fmt,
  );
  assert.deepEqual(groups.map((g) => [g.label, g.cell, g.people.map((p) => p.name)]), [
    ['La France', 'right', ['Léa']],
    ['La Russie', 'wrong', ['Karim', 'Théo']],
    ['La Chine', 'wrong', ['Sam']],
    [null, 'none', ['Zoé']],
  ]);
  assert.ok(groups.every((g) => !g.each));
});

test('numbers are grouped by how close they were, each player keeping their own value', () => {
  const value = (v: number) => ({ kind: 'value' as const, value: v, unit: '' });
  const groups = answerGroups([ans('Léa', value(210), 'partial'), ans('Karim', value(206), 'right'), ans('Théo', value(300), 'wrong'), ans('Sam', value(212), 'partial')], fmt);
  assert.deepEqual(groups.map((g) => [g.label, g.cell, g.people.map((p) => p.name)]), [
    [null, 'right', ['Karim']],
    [null, 'partial', ['Léa', 'Sam']],
    [null, 'wrong', ['Théo']],
  ]);
  assert.ok(groups.every((g) => g.each));
});

test('an opinion groups by answer without right or wrong; an answer with no text (a vote) stays one group', () => {
  const groups = answerGroups([ans('Léa', choice('Pain au chocolat'), 'none'), ans('Karim', choice('Chocolatine'), 'none'), ans('Théo', choice('Pain au chocolat'), 'none')], fmt);
  assert.deepEqual(groups.map((g) => [g.label, g.people.length]), [['Pain au chocolat', 2], ['Chocolatine', 1]]);
  const votes = answerGroups([ans('Léa', { kind: 'text', text: '' }, 'none'), ans('Karim', { kind: 'text', text: '' }, 'none')], fmt);
  assert.deepEqual(votes.map((g) => [g.label, g.people.length]), [[null, 2]]);
});

const q = (over: Partial<ResultsQuestion>): ResultsQuestion => ({ n: 1, type: 'quiz', title: 'Q', media: null, right: 2, total: 5, correct: null, opinion: null, ...over });

test('the success rate of a question, none for an opinion or a game with no player', () => {
  assert.equal(successRate(q({})), 0.4);
  assert.equal(successRate(q({ right: 0, total: 0 })), 0);
  assert.equal(successRate(q({ n: null, opinion: { kind: 'poll', options: [], counts: [], voters: 0 } })), null);
});

test('an opinion as bars: poll options, scale values with their words, words and ideas most given first', () => {
  assert.deepEqual(opinionBars({ kind: 'poll', options: ['A', 'B'], counts: [3, 1], voters: 4 }), [{ label: 'A', count: 3 }, { label: 'B', count: 1 }]);
  assert.deepEqual(opinionBars({ kind: 'scale', scale: '1-5', low: 'Bof', high: 'Top', counts: [0, 1, 0, 2, 1], voters: 4 }), [
    { label: '1 · Bof', count: 0 }, { label: '2', count: 1 }, { label: '3', count: 0 }, { label: '4', count: 2 }, { label: '5 · Top', count: 1 },
  ]);
  assert.deepEqual(opinionBars({ kind: 'cloud', words: [{ text: 'chat', count: 1 }, { text: 'chien', count: 4 }], voters: 4 }), [{ label: 'chien', count: 4 }, { label: 'chat', count: 1 }]);
  assert.deepEqual(opinionBars({ kind: 'brainstorm', ideas: [{ text: 'Pizza', votes: 3, authors: [] }], voters: 3 }), [{ label: 'Pizza', count: 3 }]);
  assert.equal(opinionBars({ kind: 'pin', board: { kind: 'map', map: 'france' }, pins: [], voters: 0 }), null);
});
