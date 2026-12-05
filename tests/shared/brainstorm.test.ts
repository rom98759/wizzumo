import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_IDEAS, addIdeas, cleanVotes, rankIdeas, votableIdeas, type Idea } from '../../shared/brainstorm.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { isScored } from '../../shared/scoring.ts';

test('a brainstorm question has defaults, is never scored, and keeps its limits', () => {
  const r = validateQuiz({ title: 'T', questions: [{ type: 'brainstorm', question: 'Quel cadeau ?' }] });
  assert.ok(r.ok);
  const q = r.quiz.questions[0]!;
  assert.ok(q.type === 'brainstorm');
  assert.deepEqual([q.maxIdeas, q.votes, q.voteTime], [3, 3, 30]);
  assert.equal(isScored(q), false);
  const bad = (extra: Record<string, unknown>) => validateQuiz({ title: 'T', questions: [{ type: 'brainstorm', question: '?', ...extra }] }).ok;
  assert.equal(bad({ maxIdeas: 4 }), false);
  assert.equal(bad({ votes: -1 }), false);
  assert.equal(bad({ votes: 6 }), false);
  assert.equal(bad({ voteTime: 5 }), false);
  assert.equal(bad({ voteTime: 121 }), false);
  assert.equal(bad({ maxIdeas: 1, votes: 5, voteTime: 120 }), true);
});

test('ideas get numbered in arrival order and the same idea typed twice becomes one idea with two authors', () => {
  let ideas: Idea[] = [];
  ideas = addIdeas(ideas, 'a', ['Dîner surprise', 'Un vélo']);
  ideas = addIdeas(ideas, 'b', ['  dîner  SURPRISE ', 'Une enceinte']);
  assert.deepEqual(ideas, [
    { id: 0, text: 'Dîner surprise', authors: ['a', 'b'] },
    { id: 1, text: 'Un vélo', authors: ['a'] },
    { id: 2, text: 'Une enceinte', authors: ['b'] },
  ]);
});

test('one player repeating their own idea adds nothing, and the wall stops at MAX_IDEAS', () => {
  let ideas = addIdeas([], 'a', ['Chat', 'chat']);
  assert.equal(ideas.length, 1);
  assert.deepEqual(ideas[0]!.authors, ['a']);
  for (let i = 0; i < MAX_IDEAS + 5; i++) ideas = addIdeas(ideas, `p${i}`, [`idée ${i}`]);
  assert.equal(ideas.length, MAX_IDEAS);
  // an idea already on the wall still collects authors once it is full
  ideas = addIdeas(ideas, 'late', ['Chat']);
  assert.deepEqual(ideas[0]!.authors, ['a', 'late']);
});

test('nobody votes for their own idea, even one they share with someone else', () => {
  const ideas: Idea[] = [
    { id: 0, text: 'A', authors: ['a', 'b'] },
    { id: 1, text: 'B', authors: ['b'] },
    { id: 2, text: 'C', authors: ['c'] },
  ];
  assert.deepEqual(votableIdeas(ideas, 'a').map((i) => i.id), [1, 2]);
  assert.deepEqual(votableIdeas(ideas, 'z').map((i) => i.id), [0, 1, 2]);
});

test('a vote is a short list of distinct, votable idea ids', () => {
  const ideas: Idea[] = [
    { id: 0, text: 'A', authors: ['a'] },
    { id: 1, text: 'B', authors: ['b'] },
    { id: 2, text: 'C', authors: ['c'] },
    { id: 3, text: 'D', authors: ['d'] },
  ];
  assert.deepEqual(cleanVotes(ideas, 'a', [1, 2], 3), [1, 2]);
  assert.deepEqual(cleanVotes(ideas, 'a', [3, 1, 2], 3), [3, 1, 2]);
  assert.equal(cleanVotes(ideas, 'a', [], 3), null, 'at least one');
  assert.equal(cleanVotes(ideas, 'a', [1, 2, 3, 0], 3), null, 'too many');
  assert.equal(cleanVotes(ideas, 'a', [0], 3), null, 'own idea');
  assert.equal(cleanVotes(ideas, 'a', [1, 1], 3), null, 'twice the same');
  assert.equal(cleanVotes(ideas, 'a', [9], 3), null, 'unknown');
  assert.equal(cleanVotes(ideas, 'a', [1.5], 3), null, 'not an integer');
  assert.equal(cleanVotes(ideas, 'a', 'x', 3), null, 'not a list');
});

test('ideas are ranked by votes, ties keep arrival order', () => {
  const ideas: Idea[] = [
    { id: 0, text: 'A', authors: ['a'] },
    { id: 1, text: 'B', authors: ['b'] },
    { id: 2, text: 'C', authors: ['c'] },
  ];
  const votes = new Map([['a', [1, 2]], ['b', [2]], ['c', [1]], ['d', [2, 0]]]);
  assert.deepEqual(rankIdeas(ideas, votes).map((i) => [i.id, i.votes]), [[2, 3], [1, 2], [0, 1]]);
  assert.deepEqual(rankIdeas(ideas, new Map()).map((i) => i.id), [0, 1, 2]);
});
