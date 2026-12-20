import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, type GameOptions } from '../../server/engine/game.ts';
import type { Answer } from '../../shared/quiz.ts';
import { fakeClock } from '../helpers/fakeClock.ts';
import { Q, allTypesQuiz, makeQuiz } from '../helpers/quizzes.ts';
import { TRACKS } from '../../shared/music.ts';

function setup(quiz = allTypesQuiz(), opts: Partial<GameOptions> = {}) {
  const clock = fakeClock();
  const changes: unknown[] = [];
  const game = new Game({ code: '123456', quiz, clock, onChange: (s) => changes.push(s), ...opts });
  const join = (name: string) => {
    const r = game.addPlayer({ name, avatar: '🐱', color: '#ff0000' });
    assert.ok(r.ok, `join failed for ${name}`);
    return r;
  };
  return { clock, game, changes, join };
}

/** A shape-valid answer for whatever question is open, in display order. */
function anyAnswer(game: Game): Answer {
  const q = game.currentQuestion();
  assert.ok(q && q.type !== 'content');
  switch (q.type) {
    case 'quiz':
    case 'true_false':
    case 'poll':
      return { choices: [0] };
    case 'slider':
      return { value: q.min };
    case 'open':
      return { text: 'chien' };
    case 'order':
      return { order: q.items.map((_, i) => i) };
    case 'word_cloud':
      return { words: ['chat'] };
    case 'scale':
      return { value: q.scale === '1-5' ? 1 : 0 };
    case 'pin':
      return { x: 0.5, y: 0.5 };
    case 'brainstorm':
      return { ideas: ['idée'] };
  }
}

test('full solo flow reaches podium', () => {
  const { game, join } = setup();
  const a = join('Alice');
  const b = join('Bob');
  const phase = () => game.phase;
  assert.equal(phase(), 'lobby');
  assert.equal(game.next(), true);
  let guard = 0;
  while (phase() !== 'podium' && guard++ < 50) {
    if (phase() === 'answering') {
      for (const p of [a, b]) {
        const r = game.submitAnswer(p.playerId, game.questionIndex, anyAnswer(game), 0);
        if (phase() !== 'answering') break;
        assert.ok(r.ok);
      }
      continue;
    }
    assert.equal(game.next(), true, `next failed in ${game.phase}`);
  }
  assert.equal(game.phase, 'podium');
  assert.equal(game.next(), false);
});

test('content slide is not revealed by a stale timer', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ timeLimit: 30 }), Q.content()]));
  join('Alice');
  game.next(); // -> answering (readTime 0)
  assert.equal(game.phase, 'answering');
  game.next(); // -> reveal
  game.next(); // -> leaderboard (more questions follow)
  game.next(); // -> content
  assert.equal(game.phase, 'content');
  clock.advance(60_000);
  assert.equal(game.phase, 'content');
});

test('reading opens answers after readTime then reveals after timeLimit', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ readTime: 3, timeLimit: 10 })]));
  join('Alice');
  game.next();
  assert.equal(game.phase, 'reading');
  clock.advance(2_999);
  assert.equal(game.phase, 'reading');
  clock.advance(1);
  assert.equal(game.phase, 'answering');
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal');
});

test('auto reveal when all connected players answered', () => {
  const { game, join } = setup(makeQuiz([Q.quiz()]));
  const a = join('Alice');
  const b = join('Bob');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  assert.equal(game.phase, 'answering');
  game.disconnectPlayer(b.playerId);
  assert.equal(game.phase, 'reveal');
});

test('next is idempotent per phase via expected phase', () => {
  const { game, join } = setup(makeQuiz([Q.quiz({ readTime: 5 })]));
  join('Alice');
  game.next();
  assert.equal(game.phase, 'reading');
  assert.equal(game.next('reading'), true);
  assert.equal(game.next('reading'), false);
  assert.equal(game.phase, 'answering');
});

test('rejects duplicate, late and stale answers', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  join('Bob');
  game.next();
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { choices: [0] }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { choices: [1] }, 0), { ok: false, error: 'duplicate' });
  game.next(); // reveal
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { choices: [0] }, 0), { ok: false, error: 'phase' });
  game.next(); // leaderboard
  game.next(); // question 2 answering
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { choices: [0] }, 0), { ok: false, error: 'stale' });
  assert.deepEqual(game.submitAnswer('nobody', 1, { choices: [0] }, 0), { ok: false, error: 'unknown' });
  assert.deepEqual(game.submitAnswer(a.playerId, 1, { choices: [9] }, 0), { ok: false, error: 'shape' });
  assert.deepEqual(game.submitAnswer(a.playerId, 1, { text: 'x' }, 0), { ok: false, error: 'shape' });
});

test('a correct answer scores once with speed and latency compensation', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ timeLimit: 20 })]));
  const a = join('Alice');
  join('Bob');
  game.next();
  clock.advance(10_200);
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 200); // 10 s really spent
  game.next();
  assert.equal(game.getPlayer(a.playerId)?.score, 750);
});

test('all players gone does not stall', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ timeLimit: 10 }), Q.quiz()]));
  const a = join('Alice');
  const b = join('Bob');
  game.next();
  game.disconnectPlayer(a.playerId);
  game.disconnectPlayer(b.playerId);
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal');
  clock.advance(25_000);
  assert.equal(game.getPlayer(a.playerId)?.connected, false);
  assert.equal(game.next(), true);
  assert.equal(game.phase, 'leaderboard');
  assert.equal(game.next(), true);
  assert.equal(game.phase, 'answering');
});

test('reconnect within grace keeps score', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz()]));
  const a = join('Alice');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  const score = game.getPlayer(a.playerId)!.score;
  assert.ok(score > 0);
  game.disconnectPlayer(a.playerId);
  clock.advance(24_000);
  assert.equal(game.reconnectPlayer(a.playerId, a.token), true);
  clock.advance(10_000);
  assert.equal(game.getPlayer(a.playerId)?.score, score);
  assert.equal(game.getPlayer(a.playerId)?.connected, true);
  assert.equal(game.reconnectPlayer(a.playerId, 'wrong-token'), false);
});

test('after grace player is removed', () => {
  const { game, clock, join } = setup();
  const a = join('Alice');
  game.disconnectPlayer(a.playerId);
  clock.advance(25_000);
  assert.equal(game.getPlayer(a.playerId), null);
  assert.equal(game.reconnectPlayer(a.playerId, a.token), false);
});

test('a player cut off during the game keeps their place and score, however long it lasts', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  const b = join('Bob');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  game.submitAnswer(b.playerId, 0, { choices: [1] }, 0);
  assert.equal(game.phase, 'reveal');
  const score = game.getPlayer(a.playerId)!.score;
  assert.ok(score > 0);
  game.disconnectPlayer(a.playerId);
  clock.advance(10 * 60_000);
  assert.equal(game.getPlayer(a.playerId)?.score, score);
  assert.equal(game.reconnectPlayer(a.playerId, a.token), true);
});

test('time spent paused does not count against the players', () => {
  const answerAfter = (pauseMs: number) => {
    const { game, clock, join } = setup(makeQuiz([Q.quiz({ readTime: 0 })]));
    const a = join('Alice');
    game.next();
    clock.advance(1000);
    if (pauseMs) {
      assert.equal(game.pause(), true);
      clock.advance(pauseMs);
      assert.equal(game.resume(), true);
    }
    game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
    return game.getPlayer(a.playerId)!.score;
  };
  assert.equal(answerAfter(4000), answerAfter(0));
});

test('an empty lobby cannot start', () => {
  const { game, join } = setup();
  assert.equal(game.next(), false);
  assert.equal(game.phase, 'lobby');
  join('Alice');
  assert.equal(game.next(), true);
});

test('join after start becomes a request the remote sees, not a player yet', () => {
  const { game, join } = setup();
  join('Alice');
  game.next();
  const r = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(r.ok && r.pending);
  assert.equal(game.isPending(r.playerId), true);
  assert.equal(game.getPlayer(r.playerId), null);
  assert.equal(game.playerView(r.playerId), null);
  assert.deepEqual(game.remoteView().admission.requests.map((q) => q.name), ['Late']);
  assert.equal(game.hostView().players.length, 1);
  assert.equal('admission' in game.hostView(), false);
});

test('a player accepted during a question enters after it, with the last player\'s score', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  const b = join('Bob');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok && late.pending);
  assert.equal(game.admit(late.playerId, true), true);
  assert.equal(game.remoteView().admission.requests.length, 0);
  assert.equal(game.getPlayer(late.playerId), null);
  game.submitAnswer(b.playerId, 0, { choices: [1] }, 0);
  assert.equal(game.phase, 'reveal');
  assert.equal(game.getPlayer(late.playerId), null);
  game.next();
  assert.equal(game.phase, 'leaderboard');
  const p = game.getPlayer(late.playerId);
  assert.ok(p);
  assert.equal(p.score, game.getPlayer(b.playerId)!.score);
  assert.equal(game.isPending(late.playerId), false);
  game.next();
  assert.equal(game.playerView(late.playerId)?.phase, 'answering');
});

test('late players can start at 0 instead', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  assert.equal(game.phase, 'reveal');
  game.next();
  assert.equal(game.phase, 'leaderboard');
  game.setLateScore('zero');
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok);
  game.admit(late.playerId, true);
  // between questions the player is in at once
  assert.equal(game.getPlayer(late.playerId)?.score, 0);
  assert.equal(game.getPlayer(late.playerId)?.rank, 2);
});

test('a refused request is gone', () => {
  const { game, join } = setup();
  join('Alice');
  game.next();
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok);
  assert.equal(game.admit(late.playerId, false), true);
  assert.equal(game.isPending(late.playerId), false);
  assert.equal(game.admit(late.playerId, true), false);
  assert.deepEqual(game.remoteView().admission.requests, []);
});

test('auto-admit accepts requests as they come, and the ones already waiting', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  join('Alice');
  game.next();
  const first = game.addPlayer({ name: 'First', avatar: '🐶', color: '#00ff00' });
  assert.ok(first.ok);
  game.setAutoAdmit(true);
  const second = game.addPlayer({ name: 'Second', avatar: '🐶', color: '#00ff00' });
  assert.ok(second.ok);
  assert.equal(game.remoteView().admission.auto, true);
  assert.deepEqual(game.remoteView().admission.requests, []);
  while (game.phase !== 'answering' || game.questionIndex !== 1) game.next();
  assert.ok(game.getPlayer(first.playerId));
  assert.ok(game.getPlayer(second.playerId));
});

test('a waiting phone that drops keeps its request through the grace period only', () => {
  const { game, join, clock } = setup();
  join('Alice');
  game.next();
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok);
  game.disconnectPlayer(late.playerId);
  assert.equal(game.reconnectPlayer(late.playerId, late.token), true);
  game.disconnectPlayer(late.playerId);
  clock.advance(60_000);
  assert.equal(game.isPending(late.playerId), false);
});

test('nobody can ask to join once the podium is up', () => {
  const { game, join } = setup(makeQuiz([Q.content()]));
  join('Alice');
  game.next();
  game.next();
  assert.equal(game.phase, 'podium');
  assert.deepEqual(game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' }), { ok: false, error: 'started' });
});

test('after start, a disconnected player takes their seat back with the same name', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [0] }, 0);
  const score = game.getPlayer(a.playerId)!.score;
  assert.ok(score > 0);
  game.disconnectPlayer(a.playerId);
  const r = game.addPlayer({ name: '  alice ', avatar: '🐶', color: '#00ff00' });
  assert.ok(r.ok);
  assert.equal(r.playerId, a.playerId);
  assert.notEqual(r.token, a.token);
  const p = game.getPlayer(a.playerId)!;
  assert.equal(p.connected, true);
  assert.equal(p.score, score);
  assert.equal(p.avatar, '🐱');
  assert.equal(game.reconnectPlayer(a.playerId, a.token), false);
  assert.equal(game.reconnectPlayer(a.playerId, r.token), true);
});

test('a connected player\'s name cannot be used to take their seat', () => {
  const { game, join } = setup();
  const a = join('Alice');
  game.next();
  const r = game.addPlayer({ name: 'Alice', avatar: '🐶', color: '#00ff00' });
  assert.ok(r.ok && r.pending);
  assert.notEqual(r.playerId, a.playerId);
  assert.deepEqual(game.remoteView().admission.requests.map((q) => q.name), ['Alice 2']);
});

test('in the lobby, rejoining with the name of a player still in grace takes their seat', () => {
  const { game, join, clock } = setup();
  const a = join('Alice');
  game.disconnectPlayer(a.playerId);
  const r = game.addPlayer({ name: 'Alice', avatar: '🐶', color: '#00ff00' });
  assert.ok(r.ok);
  assert.equal(r.playerId, a.playerId);
  clock.advance(60_000);
  assert.ok(game.getPlayer(a.playerId));
});

test('taking a seat back ignores accents and case in the name', () => {
  const { game, join } = setup();
  const a = join('Léa');
  game.next();
  game.disconnectPlayer(a.playerId);
  const r = game.addPlayer({ name: 'LEA', avatar: '🐶', color: '#00ff00' });
  assert.ok(r.ok && r.resumed);
  assert.equal(r.playerId, a.playerId);
});

test('a phone turned away cannot ask again in the same game', () => {
  const { game, join } = setup();
  join('Alice');
  game.next();
  const troll = game.addPlayer({ name: 'Troll', avatar: '🐸', color: '#00ff00', device: 'phone-1' });
  assert.ok(troll.ok);
  game.admit(troll.playerId, false);
  assert.deepEqual(game.addPlayer({ name: 'Gentil', avatar: '🐸', color: '#00ff00', device: 'phone-1' }), { ok: false, error: 'refused' });
  assert.ok(game.addPlayer({ name: 'Autre', avatar: '🐸', color: '#00ff00', device: 'phone-2' }).ok);
});

test('the TV lists the requests only while no remote is connected', () => {
  const { game, join } = setup();
  join('Alice');
  game.next();
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok);
  assert.deepEqual(game.hostView().requests.map((r) => r.name), ['Late']);
  game.setRemoteConnected(true);
  assert.deepEqual(game.hostView().requests, []);
  assert.equal(game.remoteView().admission.requests.length, 1);
  game.setRemoteConnected(false);
  assert.equal(game.hostView().requests.length, 1);
});

test('in teams, a late player goes to the smallest team', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  game.setMode('teams');
  for (const n of ['A', 'B', 'C']) join(n);
  game.next();
  const sizes = () => game.teamList().map((t) => game.teamMembers(t.id).length).sort();
  assert.deepEqual(sizes(), [1, 2]);
  const late = game.addPlayer({ name: 'Late', avatar: '🐶', color: '#00ff00' });
  assert.ok(late.ok);
  game.admit(late.playerId, true);
  while (game.phase !== 'answering' || game.questionIndex !== 1) game.next();
  assert.ok(game.getPlayer(late.playerId)?.teamId);
  assert.deepEqual(sizes(), [2, 2]);
});

test('accept all lets every waiting request in at once', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  join('Alice');
  game.next();
  const ids = ['A1', 'A2', 'A3'].map((name) => {
    const r = game.addPlayer({ name, avatar: '🐶', color: '#00ff00' });
    assert.ok(r.ok);
    return r.playerId;
  });
  assert.equal(game.admitAll(), 3);
  assert.deepEqual(game.remoteView().admission.requests, []);
  assert.equal(game.admitAll(), 0);
  while (game.phase !== 'answering' || game.questionIndex !== 1) game.next();
  for (const id of ids) assert.ok(game.getPlayer(id));
});

test('join beyond maxPlayers is refused', () => {
  const { game, join } = setup(allTypesQuiz(), { maxPlayers: 2 });
  join('A');
  join('B');
  assert.deepEqual(game.addPlayer({ name: 'C', avatar: '🐶', color: '#00ff00' }), { ok: false, error: 'full' });
});

test('sanitizes and dedupes names', () => {
  const { game } = setup();
  const add = (name: string) => game.addPlayer({ name, avatar: '🐶', color: '#00ff00' });
  const n = (r: ReturnType<typeof add>) => (r.ok ? game.getPlayer(r.playerId)?.name : r.error);
  assert.equal(n(add('  Léa  ')), 'Léa');
  assert.equal(n(add('léa')), 'léa 2');
  assert.equal([...new Intl.Segmenter().segment(n(add('😀'.repeat(30))) as string)].length, 20);
  assert.equal(n(add('   ')), 'name');
  // invisible and direction-flipping characters could fake another player's name
  assert.equal(n(add('Bo\u200Bb\u202E')), 'Bob');
  assert.equal(n(add('\u200B\u2066')), 'name');
  // characters that draw nothing (Hangul filler, blank braille) cannot make an empty-looking name
  assert.equal(n(add('\u3164\u3164')), 'name');
  assert.equal(n(add('\u2800')), 'name');
  assert.equal(n(add('Ana\u3164')), 'Ana');
  assert.equal(n(add('👨‍👩‍👧 Famille')), '👨‍👩‍👧 Famille');
  // a long duplicate loses whole words to make room for its number, not half of one
  assert.equal(n(add('Maximilien-Alexandre')), 'Maximilien-Alexandre');
  assert.equal(n(add('Maximilien-Alexandre')), 'Maximilien 2');
  assert.equal(n(add('Bartholomewsonjunior')), 'Bartholomewsonjunior');
  assert.equal(n(add('Bartholomewsonjunior')), 'Bartholomewsonjuni 2', 'one long word is cut where it has to');
});

test('players with the same score share the same rank', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  const b = join('Bob');
  const c = join('Chloé');
  game.next();
  while (game.phase !== 'answering') game.next();
  game.submitAnswer(a.playerId, game.questionIndex, { choices: [0] }, 0);
  game.submitAnswer(b.playerId, game.questionIndex, { choices: [1] }, 0);
  game.submitAnswer(c.playerId, game.questionIndex, { choices: [2] }, 0);
  assert.equal(game.phase, 'reveal');
  const rank = (id: string) => game.getPlayer(id)?.rank;
  assert.deepEqual([rank(a.playerId), rank(b.playerId), rank(c.playerId)], [1, 2, 2]);
});

test('avatar and color fall back to safe values', () => {
  const { game } = setup();
  const r = game.addPlayer({ name: 'X', avatar: 'not an emoji at all', color: 'red; background:url(x)' });
  assert.ok(r.ok);
  const p = game.getPlayer(r.playerId)!;
  assert.equal([...new Intl.Segmenter().segment(p.avatar)].length, 1);
  assert.match(p.color, /^#[0-9a-f]{6}$/i);
});

test('shuffled answers are scored in original order', () => {
  // random() = 0 makes the Fisher-Yates shuffle rotate the array: original 0 ends up last
  const { game, join } = setup(makeQuiz([Q.quiz({ shuffleAnswers: true })]), { random: () => 0 });
  const a = join('Alice');
  game.next();
  const displayToOriginal = game.displayOrder();
  assert.ok(displayToOriginal);
  const displayIndexOfCorrect = displayToOriginal.indexOf(0);
  assert.notEqual(displayIndexOfCorrect, 0);
  game.submitAnswer(a.playerId, 0, { choices: [displayIndexOfCorrect] }, 0);
  assert.ok(game.getPlayer(a.playerId)!.score > 0);
});

test('order items are always shuffled and scored in original order', () => {
  const { game, join } = setup(makeQuiz([Q.order()]));
  const a = join('Alice');
  game.next();
  const displayToOriginal = game.displayOrder()!;
  assert.notDeepEqual(displayToOriginal, [0, 1, 2]);
  // the player puts items back in the right order, expressed with display indices
  const answer = [0, 1, 2].map((orig) => displayToOriginal.indexOf(orig));
  game.submitAnswer(a.playerId, 0, { order: answer }, 0);
  assert.ok(game.getPlayer(a.playerId)!.score > 0);
});

test('pause freezes the countdown', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ timeLimit: 20 })]));
  join('Alice');
  game.next();
  clock.advance(5_000);
  assert.equal(game.pause(), true);
  assert.equal(game.remainingMs(), 15_000);
  clock.advance(60_000);
  assert.equal(game.phase, 'answering');
  assert.equal(game.resume(), true);
  clock.advance(14_999);
  assert.equal(game.phase, 'answering');
  clock.advance(1);
  assert.equal(game.phase, 'reveal');
});

test('streak resets on wrong answer', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz(), Q.quiz()]));
  const a = join('Alice');
  const answer = (choice: number) => {
    game.submitAnswer(a.playerId, game.questionIndex, { choices: [choice] }, 0);
  };
  game.next();
  answer(0);
  game.next();
  game.next();
  answer(0);
  assert.equal(game.getPlayer(a.playerId)?.streak, 2);
  game.next();
  game.next();
  answer(1);
  assert.equal(game.getPlayer(a.playerId)?.streak, 0);
});

test('poll does not change scores and skips the leaderboard', () => {
  const { game, join } = setup(makeQuiz([Q.poll(), Q.quiz()]));
  const a = join('Alice');
  game.next();
  game.submitAnswer(a.playerId, 0, { choices: [1] }, 0);
  assert.equal(game.phase, 'reveal');
  assert.equal(game.getPlayer(a.playerId)?.score, 0);
  game.next();
  assert.equal(game.phase, 'answering');
});

test('shuffleQuestions keeps every question exactly once', () => {
  const quiz = makeQuiz([Q.quiz({ question: 'A' }), Q.quiz({ question: 'B' }), Q.quiz({ question: 'C' })]);
  const { game, join } = setup(quiz, { random: () => 0.5 });
  join('Alice');
  game.setShuffleQuestions(true);
  game.next();
  const seen: string[] = [];
  while (game.phase !== 'podium') {
    const q = game.currentQuestion();
    if (game.phase === 'answering' && q && q.type !== 'content') seen.push(q.question);
    game.next();
  }
  assert.deepEqual(seen.sort(), ['A', 'B', 'C']);
});

test('dispose cancels timers', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz()]));
  join('Alice');
  game.next();
  game.dispose();
  clock.advance(60_000);
  assert.equal(game.phase, 'answering');
});

test('mute is a host-only setting that notifies hosts', () => {
  const { game, changes, join } = setup();
  const { playerId } = join('Léa') as { playerId: string };
  assert.equal(game.hostView().muted, false);
  changes.length = 0;
  game.setMuted(true);
  assert.equal(game.hostView().muted, true);
  assert.deepEqual(changes, ['hosts']);
  assert.equal('muted' in (game.playerView(playerId) ?? {}), false);
});

test('music: on by default, a shuffled track, skip moves on only from the track shown', () => {
  const { game, changes, join } = setup();
  const { playerId } = join('Léa') as { playerId: string };
  const first = game.hostView().music;
  assert.equal(first.on, true);
  assert.ok(first.track !== null && first.track >= 0 && first.track < TRACKS.length);
  changes.length = 0;
  game.skipTrack(first.track);
  const second = game.hostView().music.track;
  assert.notEqual(second, first.track);
  assert.deepEqual(changes, ['hosts']);
  // a late "ended" from the TV and a remote tap on the same track skip once, not twice
  game.skipTrack(first.track);
  assert.equal(game.hostView().music.track, second);
  game.setMusic(false);
  assert.deepEqual(game.hostView().music, { on: false, track: second });
  assert.equal('music' in (game.playerView(playerId) ?? {}), false);
});

test('music: the whole playlist plays before a track comes back', () => {
  const { game } = setup();
  const seen = new Set<number>();
  for (let i = 0; i < TRACKS.length; i++) {
    const at = game.hostView().music.track!;
    seen.add(at);
    game.skipTrack(at);
  }
  assert.equal(seen.size, TRACKS.length);
});

test('the leaderboard after each question can be switched off, even mid-game', () => {
  const { game, changes, join } = setup(makeQuiz([Q.quiz(), Q.quiz(), Q.quiz()]));
  const { playerId } = join('Léa') as { playerId: string };
  assert.equal(game.hostView().showLeaderboard, true);
  changes.length = 0;
  game.setShowLeaderboard(false);
  assert.deepEqual(changes, ['hosts']);
  game.next();
  game.submitAnswer(playerId, 0, { choices: [0] }, 0);
  assert.equal(game.phase, 'reveal');
  game.next();
  assert.notEqual(game.phase, 'leaderboard');
  assert.equal(game.hostView().phase === 'reading' || game.hostView().phase === 'answering', true);
  game.setShowLeaderboard(true);
  game.submitAnswer(playerId, 1, { choices: [0] }, 0);
  game.next();
  assert.equal(game.phase, 'leaderboard');
});

test('next waits while the game is paused', () => {
  const { game, join } = setup(makeQuiz([Q.quiz(), Q.quiz()]));
  join('Alice');
  game.next();
  while (game.phase !== 'answering') game.next();
  game.pause();
  assert.equal(game.next(), false, 'no reveal behind a paused screen');
  assert.equal(game.phase, 'answering');
  game.resume();
  assert.equal(game.next(), true);
});

test('word cloud: players send words, the reveal groups them, nobody scores and no leaderboard follows', () => {
  const { game, join } = setup(makeQuiz([Q.cloud({ maxWords: 2 }), Q.quiz()]));
  const a = join('Léa') as { playerId: string };
  const b = join('Tom') as { playerId: string };
  game.next();
  assert.equal(game.phase, 'answering');
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { words: ['Voix', 'Diva', 'Québec'] }, 0), { ok: false, error: 'shape' }, 'more than maxWords');
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { words: ['  '] }, 0), { ok: false, error: 'shape' });
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { words: ['x'.repeat(31)] }, 0), { ok: false, error: 'shape' });
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { words: ['Voix', 'Diva'] }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(b.playerId, 0, { words: ['voix'] }, 0), { ok: true });
  assert.equal(game.phase, 'reveal');
  const v = game.hostView();
  assert.ok(v.phase === 'reveal');
  assert.deepEqual(v.reveal, { kind: 'cloud', words: [{ text: 'Voix', count: 2 }, { text: 'Diva', count: 1 }] });
  assert.deepEqual(v.players.map((p) => p.score), [0, 0]);
  const pv = game.playerView(a.playerId);
  assert.ok(pv?.phase === 'reveal');
  assert.equal(pv.reveal?.kind, 'cloud');
  game.next();
  assert.equal(game.phase, 'answering', 'no leaderboard: straight to the next question');
});

test('scale: players pick a value on the scale, the reveal counts each value, nobody scores and no leaderboard follows', () => {
  const { game, join } = setup(makeQuiz([Q.scale(), Q.quiz()]));
  const a = join('Léa') as { playerId: string };
  const b = join('Tom') as { playerId: string };
  game.next();
  assert.equal(game.phase, 'answering');
  for (const bad of [{ value: 0 }, { value: 6 }, { value: 2.5 }, { choices: [1] }]) {
    assert.deepEqual(game.submitAnswer(a.playerId, 0, bad as never, 0), { ok: false, error: 'shape' }, JSON.stringify(bad));
  }
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { value: 4 }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(b.playerId, 0, { value: 5 }, 0), { ok: true });
  assert.equal(game.phase, 'reveal');
  const v = game.hostView();
  assert.ok(v.phase === 'reveal');
  assert.deepEqual(v.reveal, { kind: 'scale', counts: [0, 0, 0, 1, 1] });
  assert.deepEqual(v.players.map((p) => p.score), [0, 0]);
  game.next();
  assert.equal(game.phase, 'answering', 'no leaderboard: straight to the next question');
});

test('scale 0-10 takes 0 and 10', () => {
  const { game, join } = setup(makeQuiz([Q.scale({ scale: '0-10' })]));
  const a = join('Léa') as { playerId: string };
  game.next();
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { value: 11 }, 0), { ok: false, error: 'shape' });
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { value: 0 }, 0), { ok: true });
});

test('pin: players place a point on the board, scored by distance; the TV gets every pin farthest first, a phone only its own', () => {
  // on a photo twice as wide as high, 5 % circle: full points within 5 % of the width
  const { game, join } = setup(makeQuiz([Q.pin({ board: { kind: 'image', url: '/uploads/scene.jpg', ratio: 2 }, target: { x: 0.5, y: 0.5 } }), Q.quiz()]));
  const a = join('Léa') as { playerId: string };
  const b = join('Tom') as { playerId: string };
  const c = join('Zoé') as { playerId: string };
  game.next();
  for (const bad of [{ x: 1.5, y: 0.5 }, { x: 0.5 }, { x: 'a', y: 0.5 }, { value: 3 }]) {
    assert.deepEqual(game.submitAnswer(a.playerId, 0, bad as never, 0), { ok: false, error: 'shape' }, JSON.stringify(bad));
  }
  assert.deepEqual(game.submitAnswer(a.playerId, 0, { x: 0.52, y: 0.5 }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(b.playerId, 0, { x: 0.5, y: 0.8 }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(c.playerId, 0, { x: 0.9, y: 0.1 }, 0), { ok: true });
  assert.equal(game.phase, 'reveal');
  const v = game.hostView();
  assert.ok(v.phase === 'reveal' && v.reveal.kind === 'pin');
  assert.deepEqual(v.reveal.pins.map((p) => [p.playerId, p.distance]), [[c.playerId, 45], [b.playerId, 15], [a.playerId, 2]]);
  assert.deepEqual([v.reveal.target, v.reveal.radius, v.reveal.unit], [{ x: 0.5, y: 0.5 }, 5, '%']);
  const scores = Object.fromEntries(v.players.map((p) => [p.id, p.score]));
  assert.ok(scores[a.playerId]! > scores[b.playerId]! && scores[b.playerId]! > 0, 'closer scores more');
  assert.equal(scores[c.playerId], 0, 'too far: nothing');
  const pv = game.playerView(b.playerId);
  assert.ok(pv?.phase === 'reveal' && pv.reveal?.kind === 'pin');
  assert.deepEqual(pv.reveal.pins.map((p) => p.playerId), [b.playerId]);
});

test('pin: while answering nobody sees the target', () => {
  const { game, join } = setup(makeQuiz([Q.pin()]));
  const a = join('Léa') as { playerId: string };
  game.next();
  assert.equal(game.phase, 'answering');
  assert.ok(!JSON.stringify(game.hostView()).includes('target'));
  assert.ok(!JSON.stringify(game.playerView(a.playerId)).includes('target'));
});

test('the views carry the whole duration of the phase, which neither time passing nor a pause changes', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ readTime: 3, timeLimit: 20 })]));
  const a = join('Alice') as { playerId: string };
  game.next();
  const reading = game.hostView();
  assert.ok(reading.phase === 'reading');
  assert.equal(reading.totalMs, 3000);
  clock.advance(3000);
  clock.advance(7000);
  const answering = game.hostView();
  assert.ok(answering.phase === 'answering');
  assert.equal(answering.remainingMs, 13_000);
  assert.equal(answering.totalMs, 20_000, 'still the full 20 s, not what is left');
  assert.equal((game.playerView(a.playerId) as { totalMs?: number }).totalMs, 20_000);
  game.pause();
  clock.advance(60_000);
  game.resume();
  const resumed = game.hostView();
  assert.ok(resumed.phase === 'answering');
  assert.equal(resumed.totalMs, 20_000);
});

test('auto-advance: correction and standings follow by themselves after the chosen delay, the game never ends alone', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ readTime: 0 }), Q.quiz({ readTime: 0 })]));
  join('Léa');
  game.setAutoAdvance(10);
  game.next();
  assert.equal(game.phase, 'answering');
  clock.advance(10_000); // the question's own timer ends it
  assert.equal(game.phase, 'reveal');
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal', 'the correction first has its animation to play');
  clock.advance(1_500);
  assert.equal(game.phase, 'leaderboard');
  clock.advance(9_999);
  assert.equal(game.phase, 'leaderboard');
  clock.advance(1);
  assert.equal(game.phase, 'answering', 'next question');
  clock.advance(10_000 + 11_500 + 10_000);
  assert.equal(game.phase, 'podium');
  clock.advance(10 * 60_000);
  assert.equal(game.phase, 'podium');
});

test('auto-advance is off by default, can be stopped, and pressing next early does not double up', () => {
  const quiz = makeQuiz([Q.quiz({ readTime: 0 }), Q.quiz({ readTime: 0 }), Q.quiz({ readTime: 0 })]);
  const off = setup(quiz);
  off.join('Léa');
  off.game.next();
  off.clock.advance(10_000);
  off.clock.advance(60_000);
  assert.equal(off.game.phase, 'reveal', 'nobody pressed anything');

  const { game, clock, join } = setup(quiz);
  join('Léa');
  game.setAutoAdvance(5);
  game.next();
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal');
  assert.equal(game.next(), true);
  assert.equal(game.phase, 'leaderboard');
  clock.advance(5_000);
  assert.equal(game.phase, 'answering', 'the leaderboard ran its own delay, not the correction’s leftover');
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal');
  game.setAutoAdvance(0);
  clock.advance(60_000);
  assert.equal(game.phase, 'reveal', 'stopping it cancels the pending step');
});

test('auto-advance: only a few delays are accepted, a pin correction waits for its pins, a slide for reading', () => {
  const { game, clock, join } = setup(makeQuiz([Q.content(), Q.pin({ readTime: 0 }), Q.quiz({ readTime: 0 })]));
  join('Léa');
  game.setAutoAdvance(7 as never);
  assert.equal(game.autoAdvance, 0, '7 s is not one of the choices');
  game.setAutoAdvance(5);
  assert.equal(game.autoAdvance, 5);
  game.next();
  assert.equal(game.phase, 'content');
  clock.advance(9_999);
  assert.equal(game.phase, 'content', 'a slide gets twice the delay');
  clock.advance(1);
  assert.equal(game.phase, 'answering');
  clock.advance(10_000);
  assert.equal(game.phase, 'reveal');
  clock.advance(5_000 + 1_500 + 2_999);
  assert.equal(game.phase, 'reveal', 'the pins take 3 s to drop');
  clock.advance(1);
  assert.equal(game.phase, 'leaderboard');
});

test('the host view says what runs on its own: the delay chosen and the time until the next step', () => {
  const { game, clock, join } = setup(makeQuiz([Q.quiz({ readTime: 0 }), Q.quiz({ readTime: 0 })]));
  join('Léa');
  assert.equal(game.hostView().autoAdvance, 0);
  game.setAutoAdvance(10);
  assert.equal(game.hostView().autoAdvance, 10);
  game.next();
  assert.equal(game.hostView().autoNext, null, 'while answering the question’s own timer runs');
  clock.advance(10_000);
  const v = game.hostView();
  assert.deepEqual(v.autoNext, { remainingMs: 11_500, totalMs: 11_500 });
  clock.advance(11_500);
  assert.deepEqual(game.hostView().autoNext, { remainingMs: 10_000, totalMs: 10_000 }, 'the standings');
});

type Ids = { a: string; b: string; c: string };
function brainstormGame(extra: Record<string, unknown> = {}) {
  const t = setup(makeQuiz([Q.brainstorm(extra), Q.quiz()]));
  const ids: Ids = { a: t.join('Léa').playerId, b: t.join('Tom').playerId, c: t.join('Zoé').playerId };
  t.game.next();
  return { ...t, ids };
}
const ideaTexts = (game: Game) => {
  const v = game.hostView();
  assert.ok(v.phase === 'answering' && v.question.type === 'brainstorm');
  return v.question.ideas.map((i) => i.text);
};

test('brainstorm: ideas first, then a vote round, then the ranking; nobody scores and no leaderboard follows', () => {
  const { game, ids, clock } = brainstormGame();
  assert.equal(game.phase, 'answering');
  assert.deepEqual(game.submitAnswer(ids.a, 0, { ideas: ['Vélo', 'Enceinte'] }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(ids.b, 0, { ideas: ['vélo', 'Dîner'] }, 0), { ok: true });
  assert.deepEqual(ideaTexts(game), ['Vélo', 'Enceinte', 'Dîner'], 'the wall fills as ideas come in; a repeated idea is one post-it');
  const before = game.hostView();
  assert.ok(before.phase === 'answering' && before.question.type === 'brainstorm' && before.question.stage === 'ideas');
  assert.equal(before.answered, 2);
  assert.deepEqual(game.submitAnswer(ids.c, 0, { ideas: ['Voyage'] }, 0), { ok: true });
  // everyone sent ideas: the vote round opens by itself, with its own countdown
  const v = game.hostView();
  assert.ok(v.phase === 'answering' && v.question.type === 'brainstorm' && v.question.stage === 'vote');
  assert.deepEqual([v.answered, v.totalMs], [0, 15_000]);
  clock.advance(5_000);
  assert.equal(game.remainingMs(), 10_000);
  // a phone is offered every idea but its own, and is asked to answer again
  const pv = game.playerView(ids.a);
  assert.ok(pv?.phase === 'answering' && pv.question.type === 'brainstorm');
  assert.equal(pv.answered, false);
  assert.deepEqual(pv.question.ideas.map((i) => i.text), ['Dîner', 'Voyage']);
  assert.deepEqual(game.submitAnswer(ids.a, 0, { votes: [2, 3] }, 0), { ok: true });
  assert.deepEqual(game.submitAnswer(ids.b, 0, { votes: [3] }, 0), { ok: true });
  assert.equal(game.phase, 'answering');
  assert.deepEqual(game.submitAnswer(ids.c, 0, { votes: [0] }, 0), { ok: true });
  assert.equal(game.phase, 'reveal');
  const r = game.hostView();
  assert.ok(r.phase === 'reveal');
  assert.deepEqual(r.reveal, {
    kind: 'brainstorm',
    ideas: [
      { id: 3, text: 'Voyage', votes: 2, authors: [] },
      { id: 0, text: 'Vélo', votes: 1, authors: [] },
      { id: 2, text: 'Dîner', votes: 1, authors: [] },
      { id: 1, text: 'Enceinte', votes: 0, authors: [] },
    ],
  });
  assert.deepEqual(r.players.map((p) => p.score), [0, 0, 0]);
  game.next();
  assert.equal(game.phase, 'answering', 'no leaderboard: straight to the next question');
});

test('brainstorm: authors stay hidden until the remote shows them, and the remote always sees them', () => {
  const { game, ids } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['vélo', 'Dîner'] }, 0);
  game.submitAnswer(ids.c, 0, { ideas: ['Voyage'] }, 0);
  const remote = game.remoteView();
  assert.ok(remote.live?.kind === 'brainstorm');
  assert.deepEqual(remote.live.ideas.map((i) => i.authors), [[ids.a, ids.b], [ids.b], [ids.c]]);
  game.submitAnswer(ids.a, 0, { votes: [1, 2] }, 0);
  game.submitAnswer(ids.b, 0, { votes: [2] }, 0);
  game.submitAnswer(ids.c, 0, { votes: [0] }, 0);
  const hidden = game.hostView();
  assert.ok(hidden.phase === 'reveal' && hidden.reveal.kind === 'brainstorm');
  assert.deepEqual(hidden.reveal.ideas.map((i) => i.authors), [[], [], []]);
  assert.equal(hidden.authors, false);
  game.setShowAuthors(true);
  const shown = game.hostView();
  assert.ok(shown.phase === 'reveal' && shown.reveal.kind === 'brainstorm' && shown.authors);
  assert.deepEqual(shown.reveal.ideas.map((i) => [i.text, i.authors.length]), [['Voyage', 1], ['Vélo', 2], ['Dîner', 1]]);
});

test('brainstorm: every answer is checked against the round it belongs to', () => {
  const { game, ids } = brainstormGame();
  const bad = (id: string, a: unknown) => game.submitAnswer(id, 0, a as never, 0);
  assert.deepEqual(bad(ids.a, { votes: [0] }), { ok: false, error: 'shape' }, 'no vote before the ideas are in');
  assert.deepEqual(bad(ids.a, { ideas: [] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { ideas: ['  '] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { ideas: ['a', 'b', 'c'] }), { ok: false, error: 'shape' }, 'more than maxIdeas');
  assert.deepEqual(bad(ids.a, { ideas: ['x'.repeat(61)] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { words: ['x'] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { ideas: ['Vélo'] }), { ok: true });
  assert.deepEqual(bad(ids.a, { ideas: ['Encore'] }), { ok: false, error: 'duplicate' });
  bad(ids.b, { ideas: ['Dîner'] });
  bad(ids.c, { ideas: ['Voyage'] });
  assert.deepEqual(bad(ids.a, { ideas: ['Trop tard'] }), { ok: false, error: 'shape' }, 'the ideas are closed: only votes now');
  assert.deepEqual(bad(ids.a, { votes: [0] }), { ok: false, error: 'shape' }, 'not for your own idea');
  assert.deepEqual(bad(ids.a, { votes: [1, 1] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { votes: [1, 2, 0] }), { ok: false, error: 'shape' }, 'more votes than allowed');
  assert.deepEqual(bad(ids.a, { votes: [9] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { votes: [] }), { ok: false, error: 'shape' });
  assert.deepEqual(bad(ids.a, { votes: [1] }), { ok: true });
  assert.deepEqual(bad(ids.a, { votes: [2] }), { ok: false, error: 'duplicate' });
});

test('brainstorm: the timers move on by themselves, and the animator can skip a round', () => {
  const { game, ids, clock } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  clock.advance(19_999);
  assert.equal(game.hostView().phase, 'answering');
  clock.advance(1);
  assert.equal(game.phase, 'reveal', 'one idea is not enough to vote on');
  game.next();
  assert.equal(game.phase, 'answering');
});

test('brainstorm: with enough ideas the clock runs the vote round, then the reveal', () => {
  const { game, ids, clock } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['Dîner'] }, 0);
  clock.advance(20_000);
  let v = game.hostView();
  assert.ok(v.phase === 'answering' && v.question.type === 'brainstorm' && v.question.stage === 'vote');
  assert.equal(game.remainingMs(), 15_000);
  game.submitAnswer(ids.a, 0, { votes: [1] }, 0);
  clock.advance(15_000);
  assert.equal(game.phase, 'reveal');
  v = game.hostView();
  assert.ok(v.phase === 'reveal' && v.reveal.kind === 'brainstorm');
  assert.deepEqual(v.reveal.ideas.map((i) => [i.text, i.votes]), [['Dîner', 1], ['Vélo', 0]]);
});

test('brainstorm: the animator skips from the ideas to the vote, then to the reveal', () => {
  const { game, ids } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['Dîner'] }, 0);
  assert.equal(game.next('answering'), true);
  const v = game.hostView();
  assert.ok(v.phase === 'answering' && v.question.type === 'brainstorm' && v.question.stage === 'vote');
  assert.equal(game.next('answering'), true);
  assert.equal(game.phase, 'reveal');
});

test('brainstorm: a player with nothing left to vote for does not hold the reveal back', () => {
  const { game, ids } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.c, 0, { ideas: ['Voyage'] }, 0);
  // a and b share their only idea: they can only vote for Voyage; c can vote for Vélo
  game.submitAnswer(ids.a, 0, { votes: [1] }, 0);
  game.submitAnswer(ids.b, 0, { votes: [1] }, 0);
  assert.equal(game.phase, 'answering');
  game.submitAnswer(ids.c, 0, { votes: [0] }, 0);
  assert.equal(game.phase, 'reveal');
});

test('brainstorm: everyone leaving during the vote round still reveals', () => {
  const { game, ids } = brainstormGame();
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['Dîner'] }, 0);
  game.submitAnswer(ids.c, 0, { ideas: ['Voyage'] }, 0);
  game.submitAnswer(ids.a, 0, { votes: [1] }, 0);
  game.submitAnswer(ids.b, 0, { votes: [2] }, 0);
  game.disconnectPlayer(ids.c);
  assert.equal(game.phase, 'reveal');
});

test('a shuffled game still opens on a slide pinned to the first place', () => {
  for (let seed = 1; seed <= 10; seed++) {
    let n = seed;
    const quiz = makeQuiz([Q.quiz({ question: 'Présentation', keepPlace: true }), Q.quiz(), Q.quiz()]);
    const game = new Game({ code: '123456', quiz, clock: fakeClock(), onChange: () => {}, random: () => ((n = (n * 16807) % 2147483647) / 2147483647) });
    game.setShuffleQuestions(true);
    assert.ok(game.addPlayer({ name: 'A', avatar: '🐱', color: '#ff0000' }).ok);
    game.next();
    const now = game.currentQuestion();
    assert.equal(now && 'question' in now ? now.question : null, 'Présentation', `seed ${seed}`);
  }
});

test('brainstorm without votes (an open question): once the answers are in, straight to the wall of answers', () => {
  const { game, ids } = brainstormGame({ votes: 0, maxIdeas: 1 });
  game.submitAnswer(ids.a, 0, { ideas: ['Vélo'] }, 0);
  game.submitAnswer(ids.b, 0, { ideas: ['Dîner'] }, 0);
  game.submitAnswer(ids.c, 0, { ideas: ['Voyage'] }, 0);
  assert.equal(game.phase, 'reveal');
  const r = game.hostView();
  assert.ok(r.phase === 'reveal' && r.reveal?.kind === 'brainstorm');
  assert.deepEqual(r.reveal.ideas.map((i) => i.text), ['Vélo', 'Dîner', 'Voyage']);
});

test('an opinion pin: no target, no points, no leaderboard; the TV gets every pin, a phone only its own', () => {
  const { game, join } = setup(makeQuiz([Q.pin({ opinion: true, target: undefined, label: '' }), Q.quiz()]));
  const a = join('Léa') as { playerId: string };
  const b = join('Tom') as { playerId: string };
  game.next();
  const asked = game.playerView(a.playerId);
  assert.ok(asked?.phase === 'answering' && asked.question.type === 'pin' && asked.question.opinion === true);
  game.submitAnswer(a.playerId, 0, { x: 0.2, y: 0.3 }, 0);
  game.submitAnswer(b.playerId, 0, { x: 0.7, y: 0.6 }, 0);
  const v = game.hostView();
  assert.ok(v.phase === 'reveal' && v.reveal.kind === 'pin');
  assert.equal(v.reveal.target, null);
  assert.deepEqual(v.reveal.pins.map((p) => [p.x, p.y]), [[0.2, 0.3], [0.7, 0.6]]);
  assert.deepEqual(v.players.map((p) => p.score), [0, 0]);
  const pv = game.playerView(b.playerId);
  assert.ok(pv?.phase === 'reveal' && pv.reveal?.kind === 'pin');
  assert.deepEqual(pv.reveal.pins.map((p) => p.playerId), [b.playerId]);
  game.next();
  assert.equal(game.phase, 'answering', 'no leaderboard after an opinion');
});
