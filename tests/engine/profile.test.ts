import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../../server/engine/game.ts';
import { PLAYER_COLORS } from '../../shared/avatars.ts';
import { isDressed } from '../../shared/dressed.ts';
import { encodeDoodle } from '../../shared/doodle.ts';
import { fakeClock } from '../helpers/fakeClock.ts';
import { Q, makeQuiz } from '../helpers/quizzes.ts';

const drawing = encodeDoodle([{ c: 1, pts: [[5, 5], [40, 40]] }]);

function setup() {
  let changes = 0;
  const game = new Game({ code: '123456', quiz: makeQuiz([Q.quiz()]), clock: fakeClock(), onChange: () => void changes++ });
  const r = game.addPlayer({ name: 'Léa', avatar: '🐱', color: '#d9472b' });
  assert.ok(r.ok);
  return { game, id: r.playerId, changes: () => changes };
}

test('a player can switch to a drawing and another colour in the lobby', () => {
  const { game, id } = setup();
  assert.deepEqual(game.setProfile(id, { avatar: drawing, color: '#3f6fb5' }), { ok: true });
  const p = game.getPlayer(id)!;
  assert.equal(p.avatar, drawing);
  assert.equal(p.color, '#3f6fb5');
});

test('an emoji can be chosen too, and each field is optional', () => {
  const { game, id } = setup();
  assert.deepEqual(game.setProfile(id, { avatar: '🦊' }), { ok: true });
  assert.equal(game.getPlayer(id)!.avatar, '🦊');
  assert.equal(game.getPlayer(id)!.color, '#d9472b');
  assert.deepEqual(game.setProfile(id, { color: '#0f7a80' }), { ok: true });
  assert.equal(game.getPlayer(id)!.color, '#0f7a80');
});

test('a dressed-up animal is accepted, a made-up one is not', () => {
  const { game, id } = setup();
  assert.deepEqual(game.setProfile(id, { avatar: '@1f43c.1f451.-.1f339.p' }), { ok: true });
  assert.equal(game.getPlayer(id)!.avatar, '@1f43c.1f451.-.1f339.p');
  assert.deepEqual(game.setProfile(id, { avatar: '@1f43c.1f43c.-.-.p' }), { ok: false, error: 'shape' });
  assert.deepEqual(game.setProfile(id, { avatar: '@nope.-.-.-.p' }), { ok: false, error: 'shape' });
});

test('junk avatars and colours are refused instead of silently replaced', () => {
  const { game, id } = setup();
  for (const avatar of ['hello', '~zz', '<img>', '']) assert.deepEqual(game.setProfile(id, { avatar }), { ok: false, error: 'shape' }, avatar);
  assert.deepEqual(game.setProfile(id, { color: 'red' }), { ok: false, error: 'shape' });
  assert.deepEqual(game.setProfile(id, {}), { ok: false, error: 'shape' });
  assert.equal(game.getPlayer(id)!.avatar, '🐱');
});

test('the profile is frozen once the game has started', () => {
  const { game, id } = setup();
  game.next();
  assert.deepEqual(game.setProfile(id, { avatar: '🦊' }), { ok: false, error: 'started' });
});

test('an unknown player is refused', () => {
  const { game } = setup();
  assert.deepEqual(game.setProfile('nope', { avatar: '🦊' }), { ok: false, error: 'role' });
});

test('a profile change notifies everyone so the TV redraws', () => {
  const { game, id, changes } = setup();
  const before = changes();
  game.setProfile(id, { avatar: drawing });
  assert.ok(changes() > before);
});

test('the animator can swap a drawing for a random dressed-up animal, and the player cannot draw again', () => {
  const { game, id } = setup();
  game.setProfile(id, { avatar: drawing });
  assert.equal(game.resetAvatar(id), true);
  const p = game.getPlayer(id)!;
  assert.ok(isDressed(p.avatar));
  assert.deepEqual(game.setProfile(id, { avatar: drawing }), { ok: false, error: 'locked' });
  assert.deepEqual(game.setProfile(id, { color: PLAYER_COLORS[2] }), { ok: true });
  assert.equal(game.resetAvatar('nope'), false);
});

test('the player sees in the lobby view whether their avatar is locked', () => {
  const { game, id } = setup();
  const view = () => game.playerView(id) as { phase: 'lobby'; avatarLocked: boolean };
  assert.equal(view().avatarLocked, false);
  game.resetAvatar(id);
  assert.equal(view().avatarLocked, true);
});
