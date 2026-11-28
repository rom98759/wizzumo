import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../../server/engine/game.ts';
import { TEAM_PRESETS, teamScore } from '../../server/engine/teams.ts';
import { fakeClock } from '../helpers/fakeClock.ts';
import { Q, makeQuiz } from '../helpers/quizzes.ts';

function setup(playerCount: number) {
  const game = new Game({ code: '123456', quiz: makeQuiz([Q.quiz(), Q.quiz()]), clock: fakeClock(), onChange: () => {} });
  const ids: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const r = game.addPlayer({ name: `P${i}`, avatar: '🐱', color: '#ff0000' });
    assert.ok(r.ok);
    ids.push(r.playerId);
  }
  game.setMode('teams');
  return { game, ids };
}

const sizes = (game: Game) => game.teamList().map((t) => game.teamMembers(t.id).length);

test('player-created team is joined by creator', () => {
  const { game, ids } = setup(2);
  const r = game.createTeam('Les Chats', '#00ff00', ids[0]);
  assert.ok(r.ok);
  assert.equal(game.getPlayer(ids[0]!)?.teamId, r.teamId);
  assert.equal(game.joinTeam(ids[1]!, r.teamId), true);
  assert.deepEqual(game.teamMembers(r.teamId).sort(), [ids[0], ids[1]].sort());
});

test('host-created team has no members and joinTeam rejects unknown team', () => {
  const { game, ids } = setup(1);
  const r = game.createTeam('Rouges', '#ff0000');
  assert.ok(r.ok);
  assert.equal(game.teamMembers(r.teamId).length, 0);
  assert.equal(game.joinTeam(ids[0]!, 'nope'), false);
});

test('shuffle balances within one', () => {
  const { game } = setup(7);
  game.shuffleTeams(3);
  assert.equal(game.teamList().length, 3);
  const s = sizes(game);
  assert.equal(s.reduce((a, b) => a + b, 0), 7);
  assert.ok(Math.max(...s) - Math.min(...s) <= 1, JSON.stringify(s));
});

test('shuffle defaults to 2 teams and reuses existing ones', () => {
  const { game } = setup(4);
  const r = game.createTeam('Existante', '#123456');
  assert.ok(r.ok);
  game.shuffleTeams();
  assert.equal(game.teamList().length, 2);
  assert.ok(game.teamList().some((t) => t.id === r.teamId));
  assert.deepEqual(sizes(game), [2, 2]);
});

test('unassigned players are placed at start', () => {
  const { game, ids } = setup(5);
  const a = game.createTeam('A', '#ff0000');
  const b = game.createTeam('B', '#0000ff');
  assert.ok(a.ok && b.ok);
  game.joinTeam(ids[0]!, a.teamId);
  game.joinTeam(ids[1]!, a.teamId);
  game.next();
  for (const id of ids) assert.notEqual(game.getPlayer(id)?.teamId, null);
  const s = sizes(game);
  assert.ok(Math.max(...s) - Math.min(...s) <= 1, JSON.stringify(s));
});

test('teams mode without any team creates two at start', () => {
  const { game } = setup(3);
  game.next();
  assert.equal(game.teamList().length, 2);
});

test('team score is the average of members', () => {
  assert.equal(teamScore([1000, 0]), 500);
  assert.equal(teamScore([]), 0);
  assert.equal(teamScore([1, 2]), 2);
  assert.ok(teamScore([800]) > teamScore([700, 700, 700]));
});

test('teams locked after start', () => {
  const { game, ids } = setup(2);
  game.next();
  assert.deepEqual(game.createTeam('Trop tard', '#ff0000'), { ok: false, error: 'phase' });
  const team = game.teamList()[0]!;
  assert.equal(game.joinTeam(ids[0]!, team.id), false);
});

test('max 12 teams and names are sanitized', () => {
  const { game } = setup(0);
  for (let i = 0; i < 12; i++) assert.ok(game.createTeam(`T${i}`, '#ff0000').ok);
  assert.deepEqual(game.createTeam('T13', '#ff0000'), { ok: false, error: 'limit' });
  const { game: g2 } = setup(0);
  assert.deepEqual(g2.createTeam('   ', '#ff0000'), { ok: false, error: 'name' });
});

test('deleting a team frees its members and removed players leave their team', () => {
  const { game, ids } = setup(2);
  const r = game.createTeam('A', '#ff0000', ids[0]);
  assert.ok(r.ok);
  game.joinTeam(ids[1]!, r.teamId);
  game.kick(ids[1]!);
  assert.deepEqual(game.teamMembers(r.teamId), [ids[0]]);
  game.deleteTeam(r.teamId);
  assert.equal(game.getPlayer(ids[0]!)?.teamId, null);
});

test('presets provide at least 8 names and colors', () => {
  assert.ok(TEAM_PRESETS.length >= 8);
  for (const p of TEAM_PRESETS) assert.match(p.color, /^#[0-9a-f]{6}$/i);
});

test('a team created without name or colour takes an unused preset', () => {
  const { game } = setup(0);
  const a = game.createTeam(null, '');
  const b = game.createTeam('Les Bidules', '');
  assert.ok(a.ok && b.ok);
  const [ta, tb] = game.hostView().teams;
  assert.ok(ta && tb);
  assert.notEqual(ta.name, '');
  assert.match(ta.color, /^#[0-9a-f]{6}$/);
  assert.notEqual(tb.color, '#7c3aed');
  assert.notEqual(ta.color, tb.color);
});

test('team gained is how much the team score moved on the last question', () => {
  const { game, ids } = setup(2);
  game.next();
  game.submitAnswer(ids[0]!, 0, { choices: [0] }, 0);
  game.submitAnswer(ids[1]!, 0, { choices: [1] }, 0);
  const v = game.hostView();
  assert.equal(v.phase, 'reveal');
  for (const team of v.teams) assert.equal(team.gained, team.score);
  assert.ok(v.teams.some((x) => x.gained > 0));
});
