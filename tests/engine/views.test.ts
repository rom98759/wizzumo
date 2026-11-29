import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, type ChangeScope } from '../../server/engine/game.ts';
import type { HostView, PlayerView } from '../../shared/protocol.ts';
import { fakeClock } from '../helpers/fakeClock.ts';
import { Q, makeQuiz } from '../helpers/quizzes.ts';

function setup(questions: Record<string, unknown>[], playerCount = 2, random?: () => number) {
  const changes: ChangeScope[] = [];
  const clock = fakeClock();
  const game = new Game({ code: '123456', quiz: makeQuiz(questions), clock, onChange: (s) => changes.push(s), random });
  const ids: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const r = game.addPlayer({ name: `P${i}`, avatar: '🐱', color: '#ff0000' });
    assert.ok(r.ok);
    ids.push(r.playerId);
  }
  return { game, ids, changes, clock };
}

function pv<P extends PlayerView['phase']>(game: Game, id: string, phase: P): Extract<PlayerView, { phase: P }> {
  const v = game.playerView(id);
  assert.ok(v);
  assert.equal(v.phase, phase);
  return v as Extract<PlayerView, { phase: P }>;
}

function hv<P extends HostView['phase']>(game: Game, phase: P): Extract<HostView, { phase: P }> {
  const v = game.hostView();
  assert.equal(v.phase, phase);
  return v as Extract<HostView, { phase: P }>;
}

test('player view never leaks correct answers before reveal', () => {
  const cases: [string, Record<string, unknown>, string[]][] = [
    ['quiz', Q.quiz({ options: ['Alpha', 'Bravo'], correct: [1] }), []],
    ['true_false', Q.trueFalse(), []],
    // ':42' targets the value as a JSON number; player UUIDs may contain the digits
    ['slider', Q.slider({ correct: 42, margin: 7 }), [':42', '"margin"']],
    ['open', Q.open({ accepted: ['Ornithorynque'] }), ['Ornithorynque']],
    ['order', Q.order({ items: ['un', 'deux', 'trois'] }), ['"un","deux","trois"']],
  ];
  for (const [type, question, secrets] of cases) {
    for (const readTime of [0, 3]) {
      const { game, ids } = setup([{ ...question, readTime }]);
      game.next();
      const json = JSON.stringify([game.playerView(ids[0]!), game.hostView()]);
      for (const s of ['"correct"', '"accepted"', '"correctOrder"', ...secrets]) {
        assert.ok(!json.includes(s), `${type} (readTime ${readTime}) leaks ${s}: ${json}`);
      }
    }
  }
});

test('reading and answering show the same display order', () => {
  const { game, ids } = setup([Q.quiz({ readTime: 3, shuffleAnswers: true })], 1, () => 0);
  game.next();
  const reading = pv(game, ids[0]!, 'reading').question;
  game.next();
  const answering = pv(game, ids[0]!, 'answering').question;
  assert.deepEqual(reading, answering);
  assert.equal(answering.type, 'quiz');
  if (answering.type === 'quiz') assert.notEqual(answering.options[0], 'Paris');
});

test('host reveal lists who picked what in display order', () => {
  const { game, ids } = setup([Q.quiz({ shuffleAnswers: true })], 2, () => 0);
  game.next();
  const order = game.displayOrder()!;
  const parisDisplay = order.indexOf(0);
  const lyonDisplay = order.indexOf(1);
  game.submitAnswer(ids[0]!, 0, { choices: [parisDisplay] }, 0);
  game.submitAnswer(ids[1]!, 0, { choices: [lyonDisplay] }, 0);
  const v = hv(game, 'reveal');
  assert.equal(v.reveal.kind, 'choice');
  if (v.reveal.kind !== 'choice') return;
  assert.deepEqual(v.reveal.correct, [parisDisplay]);
  assert.deepEqual(v.reveal.pickedBy[parisDisplay], [ids[0]]);
  assert.deepEqual(v.reveal.pickedBy[lyonDisplay], [ids[1]]);
  assert.equal(v.reveal.counts[parisDisplay], 1);
});

test('player reveal hides other players picks', () => {
  const { game, ids } = setup([Q.quiz(), Q.slider()]);
  game.next();
  game.submitAnswer(ids[0]!, 0, { choices: [0] }, 0);
  game.submitAnswer(ids[1]!, 0, { choices: [1] }, 0);
  const v = pv(game, ids[0]!, 'reveal');
  assert.ok(v.reveal?.kind === 'choice');
  assert.ok(v.reveal.pickedBy.every((l) => l.length === 0));
  assert.ok(!JSON.stringify(v).includes(ids[1]!));
  assert.equal(v.result.answered, true);
  assert.ok(v.result.points > 0);
  game.next();
  game.next();
  game.submitAnswer(ids[0]!, 1, { value: 40 }, 0);
  game.submitAnswer(ids[1]!, 1, { value: 60 }, 0);
  const s = pv(game, ids[0]!, 'reveal');
  assert.ok(s.reveal?.kind === 'slider');
  assert.deepEqual(s.reveal.values, [{ playerId: ids[0], value: 40 }]);
});

test('open reveal shows every answer grouped, to everyone', () => {
  const { game, ids } = setup([Q.open({ accepted: ['Chat'] })], 3);
  game.next();
  game.submitAnswer(ids[0]!, 0, { text: 'chat' }, 0);
  game.submitAnswer(ids[1]!, 0, { text: 'Chât ' }, 0);
  game.submitAnswer(ids[2]!, 0, { text: 'Une loutre' }, 0);
  const v = pv(game, ids[0]!, 'reveal');
  assert.ok(v.reveal?.kind === 'open');
  assert.deepEqual(v.reveal.answers, [
    { text: 'chat', count: 2, correct: true },
    { text: 'Une loutre', count: 1, correct: false },
  ]);
});

test('poll reveal is null for players and counted for hosts', () => {
  const { game, ids } = setup([Q.poll()]);
  game.next();
  game.submitAnswer(ids[0]!, 0, { choices: [1] }, 0);
  game.submitAnswer(ids[1]!, 0, { choices: [1] }, 0);
  assert.equal(pv(game, ids[0]!, 'reveal').reveal, null);
  const h = hv(game, 'reveal');
  assert.deepEqual(h.reveal.kind === 'poll' && h.reveal.counts, [0, 2]);
});

test('order reveal gives the correct order in display indices', () => {
  const { game, ids } = setup([Q.order()], 1);
  game.next();
  const order = game.displayOrder()!;
  const answer = [0, 1, 2].map((orig) => order.indexOf(orig));
  game.submitAnswer(ids[0]!, 0, { order: answer }, 0);
  const v = hv(game, 'reveal');
  assert.deepEqual(v.reveal, { kind: 'order', correctOrder: answer, perfectCount: 1 });
});

test('leaderboard top is capped at 5', () => {
  const { game, ids } = setup([Q.quiz(), Q.quiz()], 7);
  game.next();
  game.next();
  game.next();
  const v = pv(game, ids[0]!, 'leaderboard');
  assert.equal(v.top.length, 5);
  assert.deepEqual(v.top.map((p) => p.rank), [1, 1, 1, 1, 1], 'nobody scored: all tied first');
  assert.equal(hv(game, 'leaderboard').players.length, 7);
});

test('delta reflects rank change once per question', () => {
  // double points on questions 1 and 3, so the two players never end up tied
  const { game, ids } = setup([Q.quiz({ points: 2 }), Q.quiz(), Q.quiz({ points: 2 }), Q.quiz()]);
  const [a, b] = ids as [string, string];
  game.next();
  game.submitAnswer(a, 0, { choices: [0] }, 0);
  game.submitAnswer(b, 0, { choices: [1] }, 0);
  game.next();
  game.next();
  // b answers right, a wrong: b catches up but stays second
  game.submitAnswer(a, 1, { choices: [1] }, 0);
  game.submitAnswer(b, 1, { choices: [0] }, 0);
  game.next();
  game.next();
  game.submitAnswer(b, 2, { choices: [0] }, 0);
  game.submitAnswer(a, 2, { choices: [1] }, 0);
  const entry = (id: string) => hv(game, 'reveal').players.find((p) => p.id === id)!;
  assert.equal(entry(b).rank, 1);
  assert.equal(entry(b).delta, 1);
  assert.equal(entry(a).delta, -1);
  game.next();
  assert.equal(hv(game, 'leaderboard').players.find((p) => p.id === b)!.delta, 1);
});

test('players sorted by rank and first question has no delta', () => {
  const { game, ids } = setup([Q.quiz(), Q.quiz()]);
  game.next();
  game.submitAnswer(ids[1]!, 0, { choices: [0] }, 0);
  game.submitAnswer(ids[0]!, 0, { choices: [1] }, 0);
  const v = hv(game, 'reveal');
  assert.deepEqual(v.players.map((p) => p.id), [ids[1], ids[0]]);
  assert.ok(v.players.every((p) => p.delta === 0));
});

test('answer triggers narrow change scope', () => {
  const { game, ids, changes } = setup([Q.quiz()], 2);
  game.next();
  changes.length = 0;
  game.submitAnswer(ids[0]!, 0, { choices: [0] }, 0);
  assert.deepEqual(changes, [{ players: [ids[0]] }, 'hosts']);
});

test('answering view counts answers against connected players', () => {
  const { game, ids } = setup([Q.quiz()], 3);
  game.next();
  game.disconnectPlayer(ids[2]!);
  game.submitAnswer(ids[0]!, 0, { choices: [0] }, 0);
  const v = hv(game, 'answering');
  assert.equal(v.answered, 1);
  assert.equal(v.total, 2);
  assert.equal(pv(game, ids[0]!, 'answering').answered, true);
  assert.equal(pv(game, ids[1]!, 'answering').answered, false);
});

test('podium gives top 3, own awards and team standings', () => {
  const { game, ids } = setup([Q.quiz(), Q.quiz()], 4);
  game.setMode('teams');
  game.shuffleTeams(2);
  game.next();
  for (const id of ids) game.submitAnswer(id, 0, { choices: [0] }, 0);
  game.next();
  game.next();
  for (const id of ids) game.submitAnswer(id, 1, { choices: [0] }, 0);
  game.next();
  const v = pv(game, ids[0]!, 'podium');
  assert.equal(v.top.length, 3);
  assert.equal(v.teams.length, 2);
  assert.ok(v.myAwards.every((a) => a.playerId === ids[0]));
  const h = hv(game, 'podium');
  assert.equal(h.awards.filter((a) => a.kind === 'mvp').length, 2);
});

test('lobby view lists teams and player count; unknown player has no view', () => {
  const { game, ids } = setup([Q.quiz()], 3);
  game.setMode('teams');
  game.createTeam('Bleus', '#0000ff', ids[0]);
  const v = pv(game, ids[1]!, 'lobby');
  assert.equal(v.playerCount, 3);
  assert.deepEqual(v.teams.map((t) => [t.name, t.members]), [['Bleus', 1]]);
  assert.equal(game.playerView('nope'), null);
});

test('host view in reading and answering carries remaining time and next question', () => {
  const { game } = setup([Q.quiz({ readTime: 3, timeLimit: 20 }), Q.content()]);
  game.next();
  const r = hv(game, 'reading');
  assert.equal(r.remainingMs, 3000);
  assert.equal(r.nextQuestion && 'title' in r.nextQuestion ? r.nextQuestion.title : null, 'Pause');
  assert.deepEqual(r.progress, { index: 0, total: 2 });
});

test('gained holds the points of the last scored question until the next one', () => {
  const { game, ids } = setup([Q.quiz(), Q.poll(), Q.quiz()]);
  const [a, b] = ids as [string, string];
  game.next();
  game.submitAnswer(a, 0, { choices: [0] }, 0);
  game.submitAnswer(b, 0, { choices: [1] }, 0);
  const entry = (v: HostView, id: string) => v.players.find((p) => p.id === id)!;
  const reveal = hv(game, 'reveal');
  assert.ok(entry(reveal, a).gained > 0);
  assert.equal(entry(reveal, a).gained, entry(reveal, a).score);
  assert.equal(entry(reveal, b).gained, 0);
  game.next(); // leaderboard
  game.next(); // the poll starts
  assert.equal(entry(game.hostView(), a).gained, entry(reveal, a).gained);
});

test('the remote sees the votes as they come in, the TV screen does not', () => {
  const { game, ids } = setup([Q.quiz(), Q.quiz()], 3);
  game.next();
  game.submitAnswer(ids[0]!, 0, { choices: [0] }, 0);
  game.submitAnswer(ids[1]!, 0, { choices: [0] }, 0);
  const tv = hv(game, 'answering');
  assert.ok(!('live' in tv), 'nothing extra on the screen everybody sees');
  const remote = game.remoteView();
  assert.equal(remote.phase, 'answering');
  assert.ok(remote.live && remote.live.kind === 'choice');
  assert.equal(remote.live.counts.reduce((a, b) => a + b, 0), 2);
  assert.equal(remote.live.counts[remote.live.correct[0]!], 2, 'both picked the right one');
  game.next();
  game.next();
  assert.equal(game.remoteView().live, null, 'between questions there is nothing live');
});

test('the remote sees who is right or wrong while they answer, fastest first', () => {
  const { game, ids, clock } = setup([Q.quiz(), Q.poll()], 3);
  const [a, b, c] = ids as [string, string, string];
  game.next();
  clock.advance(1000);
  game.submitAnswer(b, 0, { choices: [1] }, 0);
  clock.advance(1000);
  game.submitAnswer(a, 0, { choices: [0] }, 0);
  const roster = game.remoteView().roster!;
  assert.deepEqual(roster.map((r) => [r.id, r.status]), [[b, 'wrong'], [a, 'right'], [c, 'waiting']]);
  assert.ok(!('roster' in game.hostView()), 'the TV never gets it');
  const forC = pv(game, c, 'answering');
  assert.ok(!JSON.stringify(forC).includes('"wrong"'), 'nor do the players');
  game.submitAnswer(c, 0, { choices: [0] }, 0);
  assert.equal(game.remoteView().phase, 'reveal');
  assert.equal(game.remoteView().roster!.find((r) => r.id === c)!.status, 'right', 'still there at the reveal');
  game.next();
  game.next();
  game.submitAnswer(a, 1, { choices: [1] }, 0);
  assert.equal(game.remoteView().roster!.find((r) => r.id === a)!.status, 'voted', 'a poll has no right answer');
});

test('on the podium the TV can open the results grid, one question, then go back', () => {
  const { game, ids } = setup([Q.quiz(), Q.poll(), Q.quiz()], 2);
  const [a, b] = ids as [string, string];
  game.next();
  game.submitAnswer(a, 0, { choices: [0] }, 0);
  game.submitAnswer(b, 0, { choices: [1] }, 0);
  while (game.hostView().phase !== 'podium') game.next();
  assert.ok(game.showResults('grid'));
  const grid = hv(game, 'podium').results!;
  assert.deepEqual(grid.questions.map((q) => [q.n, q.opinion?.kind ?? null]), [[1, null], [null, 'poll'], [2, null]], 'the poll is a page, between the two scored questions');
  assert.deepEqual(grid.players.find((p) => p.id === a)!.cells, ['right', 'none', 'none']);
  assert.equal(grid.focus, null);
  assert.ok(game.showResults(0));
  assert.deepEqual(hv(game, 'podium').results!.focus!.answers.map((x) => x.cell), ['right', 'wrong']);
  const remote = game.remoteView();
  assert.equal(remote.phase === 'podium' ? remote.results?.focus?.question : null, 0, 'the remote follows');
  assert.equal(remote.phase === 'podium' ? remote.graded : null, 3);
  assert.equal(game.showResults(5), false, 'no such question');
  assert.ok(!JSON.stringify(pv(game, a, 'podium')).includes('"cells"'), 'phones never get it');
  assert.ok(game.showResults('podium'));
  assert.equal(hv(game, 'podium').results, null);
});

test('the remote also sees what each player answered, whatever the type, and nothing for who has not answered', () => {
  const { game, ids } = setup([Q.poll(), Q.cloud(), Q.scale(), Q.pin()], 3);
  const [a, b, c] = ids as [string, string, string];
  const answers = () => Object.fromEntries(game.remoteView().roster!.map((r) => [r.id, r.answer]));
  game.next();
  game.submitAnswer(a, 0, { choices: [1] }, 0);
  game.submitAnswer(b, 0, { choices: [0] }, 0);
  assert.deepEqual(answers(), { [a]: { kind: 'choice', labels: ['Glace'] }, [b]: { kind: 'choice', labels: ['Tarte'] }, [c]: null });
  assert.ok(!('roster' in game.hostView()), 'the TV view has no roster, whatever it holds');
  game.submitAnswer(c, 0, { choices: [0] }, 0);
  game.next(); // all answered: the correction is up, a poll has no standings after it
  game.submitAnswer(a, 1, { words: ['Voix', 'Diva'] }, 0);
  assert.deepEqual(answers()[a], { kind: 'text', text: 'Voix, Diva' });
  game.next(); // close the question
  game.next(); // the correction -> the scale
  game.submitAnswer(b, 2, { value: 4 }, 0);
  assert.deepEqual(answers()[b], { kind: 'value', value: 4, unit: '' });
});
