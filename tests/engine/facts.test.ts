import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAwards, computeFacts, type AwardPlayer, type FactPlayer } from '../../server/engine/facts.ts';

const fp = (id: string, extra: Partial<FactPlayer> = {}): FactPlayer => ({
  id,
  rank: 1,
  prevRank: 1,
  streak: 0,
  missStreak: 0,
  connected: true,
  accuracy: 0,
  elapsedMs: null,
  ...extra,
});

const ap = (id: string, extra: Partial<AwardPlayer> = {}): AwardPlayer => ({
  id,
  rank: 1,
  teamId: null,
  score: 0,
  bestStreak: 0,
  correctTimesMs: [],
  pollMajorityVotes: 0,
  ...extra,
});

test('nobody fact when no one found', () => {
  const facts = computeFacts({ players: [fp('a', { rank: 1, elapsedMs: 3000 }), fp('b', { rank: 2, elapsedMs: 4000 })], firstScored: false });
  assert.deepEqual(facts[0], { kind: 'nobody' });
});

test('lonely fact when exactly one found', () => {
  const facts = computeFacts({
    players: [fp('a', { accuracy: 1, elapsedMs: 900 }), fp('b', { rank: 2, elapsedMs: 2000 }), fp('c', { rank: 3, elapsedMs: 3000 })],
    firstScored: false,
  });
  assert.deepEqual(facts[0], { kind: 'lonely', playerId: 'a' });
  assert.ok(!facts.some((f) => f.kind === 'nobody'));
});

test('"alone against everyone" needs others who answered wrong, not players who stayed silent', () => {
  const facts = computeFacts({
    players: [fp('a', { accuracy: 1, elapsedMs: 900 }), fp('b', { rank: 2 }), fp('c', { rank: 3 }), fp('d', { rank: 4, elapsedMs: 4000 })],
    firstScored: false,
  });
  assert.ok(!facts.some((f) => f.kind === 'lonely'), JSON.stringify(facts));
});

test('overtake fact when B passes A on the podium', () => {
  const facts = computeFacts({
    players: [fp('a', { rank: 2, prevRank: 1, accuracy: 1, elapsedMs: 5000 }), fp('b', { rank: 1, prevRank: 2, accuracy: 1, elapsedMs: 1000 })],
    firstScored: false,
  });
  assert.ok(facts.some((f) => f.kind === 'overtake' && f.playerId === 'b' && f.overtakenId === 'a'), JSON.stringify(facts));
});

test('no overtake on the first scored question', () => {
  const facts = computeFacts({
    players: [fp('a', { rank: 2, prevRank: 1, accuracy: 1, elapsedMs: 5000 }), fp('b', { rank: 1, prevRank: 2, accuracy: 1, elapsedMs: 1000 })],
    firstScored: true,
  });
  assert.ok(!facts.some((f) => f.kind === 'overtake'));
});

test('coldStreak at 3 misses and streak at 3 hits', () => {
  const facts = computeFacts({
    players: [fp('a', { streak: 3, accuracy: 1, elapsedMs: 2000 }), fp('b', { rank: 2, prevRank: 2, missStreak: 3 }), fp('c', { rank: 3, prevRank: 3, missStreak: 2, accuracy: 1, elapsedMs: 3000 })],
    firstScored: false,
  });
  assert.ok(facts.some((f) => f.kind === 'streak' && f.playerId === 'a' && f.count === 3));
  assert.ok(facts.some((f) => f.kind === 'coldStreak' && f.playerId === 'b' && f.count === 3));
  assert.ok(facts.length <= 3);
});

test('facts are capped at 3 in priority order', () => {
  const facts = computeFacts({
    players: [
      fp('a', { rank: 1, prevRank: 2, streak: 4, accuracy: 1, elapsedMs: 800 }),
      fp('b', { rank: 2, prevRank: 1, missStreak: 5, elapsedMs: 3000 }),
      fp('c', { rank: 3, prevRank: 3, missStreak: 3, elapsedMs: 4000 }),
    ],
    firstScored: false,
  });
  assert.deepEqual(facts.map((f) => f.kind), ['lonely', 'overtake', 'streak']);
});

test('lanterneRouge needs 3 players', () => {
  assert.ok(!computeAwards({ players: [ap('a'), ap('b', { rank: 2 })], pollCount: 0, mode: 'solo' }).some((a) => a.kind === 'lanterneRouge'));
  const awards = computeAwards({ players: [ap('a', { score: 900 }), ap('b', { rank: 2, score: 400 }), ap('c', { rank: 3 })], pollCount: 0, mode: 'solo' });
  assert.deepEqual(awards.find((a) => a.kind === 'lanterneRouge'), { kind: 'lanterneRouge', playerId: 'c' });
});

test('pollKing goes to the most majority votes when a poll happened', () => {
  const players = [ap('a', { pollMajorityVotes: 1 }), ap('b', { rank: 2, pollMajorityVotes: 2 })];
  assert.deepEqual(computeAwards({ players, pollCount: 2, mode: 'solo' }).find((a) => a.kind === 'pollKing'), { kind: 'pollKing', playerId: 'b' });
  assert.ok(!computeAwards({ players, pollCount: 0, mode: 'solo' }).some((a) => a.kind === 'pollKing'));
});

test('fastest needs 2 correct answers and uses the average', () => {
  const awards = computeAwards({
    players: [ap('a', { correctTimesMs: [500] }), ap('b', { rank: 2, correctTimesMs: [1000, 2000] }), ap('c', { rank: 3, correctTimesMs: [3000, 3000] })],
    pollCount: 0,
    mode: 'solo',
  });
  assert.deepEqual(awards.find((a) => a.kind === 'fastest'), { kind: 'fastest', playerId: 'b' });
});

test('bestStreak needs at least 2', () => {
  assert.ok(!computeAwards({ players: [ap('a', { bestStreak: 1 })], pollCount: 0, mode: 'solo' }).some((a) => a.kind === 'bestStreak'));
  assert.deepEqual(
    computeAwards({ players: [ap('a', { bestStreak: 2 }), ap('b', { rank: 2, bestStreak: 4 })], pollCount: 0, mode: 'solo' }).find((a) => a.kind === 'bestStreak'),
    { kind: 'bestStreak', playerId: 'b' },
  );
});

test('mvp per team in teams mode only', () => {
  const players = [
    ap('a', { teamId: 't1', score: 100 }),
    ap('b', { rank: 2, teamId: 't1', score: 300 }),
    ap('c', { rank: 3, teamId: 't2', score: 50 }),
  ];
  const mvps = computeAwards({ players, pollCount: 0, mode: 'teams' }).filter((a) => a.kind === 'mvp');
  assert.deepEqual(mvps.sort((x, y) => (x.teamId ?? '').localeCompare(y.teamId ?? '')), [
    { kind: 'mvp', playerId: 'b', teamId: 't1' },
    { kind: 'mvp', playerId: 'c', teamId: 't2' },
  ]);
  assert.ok(!computeAwards({ players, pollCount: 0, mode: 'solo' }).some((a) => a.kind === 'mvp'));
});

test('players who did not answer are not mocked for a wrong answer, nor praised for climbing', () => {
  const silent = computeFacts({ players: [fp('a', { rank: 1 }), fp('b', { rank: 2 })], firstScored: false });
  assert.equal(silent.some((f) => f.kind === 'nobody'), false);
  // b only reached 1st because a lost points elsewhere: no "bravo" for someone who scored nothing now
  const climb = computeFacts({ players: [fp('b', { rank: 1, prevRank: 2 }), fp('a', { rank: 2, prevRank: 1, elapsedMs: 2000 })], firstScored: false });
  assert.equal(climb.some((f) => f.kind === 'overtake'), false);
});

test('no lanterne rouge when everyone is tied', () => {
  const awards = computeAwards({ players: [ap('a', { rank: 1 }), ap('b', { rank: 2 }), ap('c', { rank: 3 })], pollCount: 0, mode: 'solo' });
  assert.equal(awards.some((a) => a.kind === 'lanterneRouge'), false);
});
