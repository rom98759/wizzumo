import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildArchive, buildResults, type QuestionLog } from '../../server/engine/results.ts';
import type { AnswerableQuestion } from '../../server/engine/game.ts';

const base = { media: null, timeLimit: 20, readTime: 0, points: 1 as const };
const quiz = (question: string, correct: number): AnswerableQuestion => ({ ...base, type: 'quiz', question, options: ['Rome', 'Milan', 'Nice'], correct: [correct], shuffleAnswers: false });
const slider: AnswerableQuestion = { ...base, type: 'slider', question: 'Année ?', min: 1700, max: 1900, step: 1, correct: 1789, margin: 5, unit: 'an', strict: false };
const players = [
  { id: 'a', name: 'Léa', avatar: '🐱', rank: 1, score: 2000 },
  { id: 'b', name: 'Tom', avatar: '🐶', rank: 2, score: 900 },
  { id: 'c', name: 'Gérard', avatar: '🦊', rank: 3, score: 0 },
];
const ans = (playerId: string, answer: QuestionLog['answers'][number]['answer'], accuracy: number, elapsedMs: number) => ({ playerId, answer, accuracy, points: accuracy * 900, elapsedMs });
const log: QuestionLog[] = [
  { n: 1, question: quiz('Capitale de l’Italie ?', 0), answers: [ans('a', { choices: [0] }, 1, 1000), ans('b', { choices: [0] }, 1, 3000), ans('c', { choices: [1] }, 0, 2000)] },
  { n: 3, question: slider, answers: [ans('a', { value: 1789 }, 1, 2000), ans('c', { value: 1900 }, 0, 4000)] },
  { n: 4, question: quiz('Ville du sud ?', 2), answers: [ans('b', { choices: [1] }, 0, 1500), ans('c', { choices: [0] }, 0, 900)] },
];

test('the grid has one row per player in rank order and one cell per scored question', () => {
  const r = buildResults(log, players, null);
  assert.deepEqual(r.questions.map((q) => [q.n, q.right, q.total]), [[1, 2, 3], [3, 1, 3], [4, 0, 3]]);
  assert.deepEqual(r.players.map((p) => [p.name, p.cells]), [
    ['Léa', ['right', 'right', 'none']],
    ['Tom', ['right', 'none', 'wrong']],
    ['Gérard', ['wrong', 'wrong', 'wrong']],
  ]);
  assert.deepEqual(r.questions.map((q) => q.type), ['quiz', 'slider', 'quiz']);
  assert.deepEqual(r.questions[0]!.correct, { kind: 'choice', labels: ['Rome'] });
  assert.deepEqual(r.questions[1]!.correct, { kind: 'value', value: 1789, unit: 'an' });
  assert.equal(r.focus, null);
});

test('each question keeps its media, so the results can show it again', () => {
  const photo = { type: 'image' as const, url: '/uploads/rome.jpg', place: 'auto' as const, start: 0 };
  const r = buildResults([{ ...log[0]!, question: { ...quiz('Capitale ?', 0), media: photo } }, log[1]!], players, null);
  assert.deepEqual(r.questions.map((q) => q.media), [photo, null]);
});

test('a question in focus lists what everybody answered, in the quiz’s own words, fastest first', () => {
  const r = buildResults(log, players, 0);
  assert.equal(r.focus!.question, 0);
  assert.deepEqual(r.focus!.answers.map((a) => [a.name, a.answer, a.cell]), [
    ['Léa', { kind: 'choice', labels: ['Rome'] }, 'right'],
    ['Gérard', { kind: 'choice', labels: ['Milan'] }, 'wrong'],
    ['Tom', { kind: 'choice', labels: ['Rome'] }, 'right'],
  ]);
  const missing = buildResults(log, players, 1).focus!.answers.find((a) => a.name === 'Tom')!;
  assert.deepEqual([missing.answer, missing.cell], [null, 'none'], 'no answer is shown as such');
});

test('not answering is not a run of wrong answers', () => {
  const silent = [{ id: 'z', name: 'Zoé', avatar: '🐭', rank: 1, score: 0 }];
  assert.deepEqual(buildResults(log, silent, null).titles.filter((x) => x.kind === 'wrongStreak'), []);
});

test('titles: the question nobody found, the fastest gun, the longest run of misses', () => {
  const r = buildResults(log, players, null);
  assert.deepEqual(r.titles, [
    { kind: 'hardest', question: 2, title: 'Ville du sud ?', right: 0, total: 3 },
    { kind: 'fastest', name: 'Léa', avatar: '🐱', avgMs: 1500 },
    { kind: 'wrongStreak', name: 'Gérard', avatar: '🦊', count: 3 },
  ]);
});

test('a focus out of range or an empty game gives nothing to show', () => {
  assert.equal(buildResults(log, players, 9).focus, null);
  assert.deepEqual(buildResults([], players, null).titles, []);
});

const poll: AnswerableQuestion = { ...base, type: 'poll', question: 'Ta ville préférée ?', options: ['Rome', 'Milan', 'Nice'], allowMultiple: true, shuffleAnswers: false } as AnswerableQuestion;
const cloud: AnswerableQuestion = { ...base, type: 'word_cloud', question: 'Un mot pour l’Italie ?', maxWords: 2 } as AnswerableQuestion;
const withOpinions: QuestionLog[] = [
  log[0]!,
  { n: null, question: poll, answers: [ans('a', { choices: [0, 2] }, 0, 1000), ans('b', { choices: [2] }, 0, 1200)] },
  log[1]!,
  { n: null, question: cloud, answers: [ans('a', { words: ['Pizza', 'Soleil'] }, 0, 900), ans('c', { words: ['pizza'] }, 0, 800)] },
  log[2]!,
];

test('opinion questions are pages in the quiz order, with their tally in the quiz’s own words', () => {
  const r = buildResults(withOpinions, players, null);
  assert.deepEqual(r.questions.map((q) => [q.n, q.opinion?.kind ?? null]), [[1, null], [null, 'poll'], [3, null], [null, 'cloud'], [4, null]]);
  assert.deepEqual(r.questions[1]!.opinion, { kind: 'poll', options: ['Rome', 'Milan', 'Nice'], counts: [1, 0, 2], voters: 2 });
  assert.deepEqual(r.questions[3]!.opinion, { kind: 'cloud', words: [{ text: 'Pizza', count: 2 }, { text: 'Soleil', count: 1 }], voters: 2 });
  assert.equal(r.questions[1]!.correct, null);
  assert.deepEqual(r.players[0]!.cells, ['right', 'none', 'right', 'none', 'none']);
});

test('opinion questions change no title and never show who said what', () => {
  assert.deepEqual(buildResults(withOpinions, players, null).titles, [
    { kind: 'hardest', question: 4, title: 'Ville du sud ?', right: 0, total: 3 },
    { kind: 'fastest', name: 'Léa', avatar: '🐱', avgMs: 1500 },
    { kind: 'wrongStreak', name: 'Gérard', avatar: '🦊', count: 3 },
  ]);
  // the answers of a poll are listed (the animator asked to see who said what) but never marked right or wrong
  const poll = buildResults(withOpinions, players, 1).focus!;
  assert.deepEqual(poll.answers.map((a) => [a.name, a.answer, a.cell]), [
    ['Léa', { kind: 'choice', labels: ['Rome', 'Nice'] }, 'none'],
    ['Tom', { kind: 'choice', labels: ['Nice'] }, 'none'],
    ['Gérard', null, 'none'],
  ]);
});

test('a scale question is an opinion page with its count per value', () => {
  const scale = { ...base, type: 'scale', question: 'Tu aimes ?', scale: '1-5', low: 'Bof', high: 'Fan' } as AnswerableQuestion;
  const r = buildResults([log[0]!, { n: null, question: scale, answers: [ans('a', { value: 4 }, 0, 900), ans('b', { value: 4 }, 0, 800), ans('c', { value: 1 }, 0, 700)] }], players, null);
  assert.deepEqual(r.questions[1]!.opinion, { kind: 'scale', scale: '1-5', low: 'Bof', high: 'Fan', counts: [1, 0, 0, 2, 0], voters: 3 });
});

test('a pin question shows each answer as its distance and the place as the right answer', () => {
  const pin = { ...base, type: 'pin', question: 'Où est Angoulême ?', board: { kind: 'image', url: '/u.jpg', ratio: 1 }, target: { x: 0.5, y: 0.5 }, radius: 5, label: 'Angoulême' } as AnswerableQuestion;
  const r = buildResults([{ n: 1, question: pin, answers: [ans('a', { x: 0.5, y: 0.6 }, 0.5, 900)] }], players, 0);
  assert.deepEqual(r.questions[0]!.correct, { kind: 'text', text: 'Angoulême' });
  assert.deepEqual(r.focus!.answers[0]!.answer, { kind: 'value', value: 10, unit: '%' });
});

const brainstorm: AnswerableQuestion = { ...base, type: 'brainstorm', question: 'Quel cadeau ?', maxIdeas: 2, votes: 2, voteTime: 20 } as AnswerableQuestion;
const brainLog: QuestionLog = {
  n: null,
  question: brainstorm,
  answers: [ans('a', { ideas: ['Vélo', 'Enceinte'] }, 0, 900), ans('b', { ideas: ['Dîner'] }, 0, 1200)],
  ideas: [
    { id: 2, text: 'Dîner', authors: ['b'], votes: 2 },
    { id: 0, text: 'Vélo', authors: ['a'], votes: 1 },
    { id: 1, text: 'Enceinte', authors: ['a'], votes: 0 },
  ],
};

test('a brainstorm is an opinion page: ideas ranked by votes, authors named only when the remote shows them', () => {
  const hidden = buildResults([log[0]!, brainLog], players, null);
  assert.deepEqual(hidden.questions[1]!.opinion, {
    kind: 'brainstorm',
    ideas: [{ text: 'Dîner', votes: 2, authors: [] }, { text: 'Vélo', votes: 1, authors: [] }, { text: 'Enceinte', votes: 0, authors: [] }],
    voters: 2,
  });
  assert.equal(hidden.questions[1]!.n, null);
  const shown = buildResults([log[0]!, brainLog], players, null, true);
  assert.deepEqual(shown.questions[1]!.opinion, {
    kind: 'brainstorm',
    ideas: [
      { text: 'Dîner', votes: 2, authors: [{ name: 'Tom', avatar: '🐶' }] },
      { text: 'Vélo', votes: 1, authors: [{ name: 'Léa', avatar: '🐱' }] },
      { text: 'Enceinte', votes: 0, authors: [{ name: 'Léa', avatar: '🐱' }] },
    ],
    voters: 2,
  });
  // who sent what is still listed on the question's own page, as for a cloud
  assert.deepEqual(buildResults([log[0]!, brainLog], players, 1).focus!.answers.map((a) => [a.name, a.answer]), [
    ['Léa', { kind: 'text', text: 'Vélo, Enceinte' }],
    ['Tom', { kind: 'text', text: 'Dîner' }],
    ['Gérard', null],
  ]);
});

test('an opinion pin is a page of its own: every pin on the board, no right answer, no cell in the grid', () => {
  const pin: AnswerableQuestion = { ...base, type: 'pin', question: 'D’où venez-vous ?', board: { kind: 'map', map: 'france' }, target: { x: 0.5, y: 0.5 }, radius: 50, label: '', opinion: true };
  const r = buildResults([{ n: null, question: pin, answers: [ans('a', { x: 0.2, y: 0.3 }, 0, 1000), ans('b', { x: 0.6, y: 0.4 }, 0, 2000)] }], players, 0);
  assert.equal(r.questions[0]!.correct, null);
  assert.deepEqual(r.questions[0]!.opinion, { kind: 'pin', board: { kind: 'map', map: 'france' }, pins: [{ x: 0.2, y: 0.3 }, { x: 0.6, y: 0.4 }], voters: 2 });
  assert.deepEqual(r.players.map((p) => p.cells), [['none'], ['none'], ['none']]);
  assert.deepEqual(r.focus!.answers[0]!.answer, { kind: 'text', text: '' });
});

test('the archive keeps the grid and every question’s answers, for the history', () => {
  const a = buildArchive(log, players);
  const { focus: _, ...grid } = buildResults(log, players, null);
  assert.deepEqual({ questions: a.questions, players: a.players, titles: a.titles }, grid);
  assert.equal(a.answers.length, log.length);
  a.answers.forEach((list, i) => assert.deepEqual(list, buildResults(log, players, i).focus!.answers));
  assert.ok(!('focus' in a));
});
