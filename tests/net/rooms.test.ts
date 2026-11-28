import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomRegistry } from '../../server/net/rooms.ts';
import { fakeClock } from '../helpers/fakeClock.ts';
import { Q, makeQuiz } from '../helpers/quizzes.ts';

test('lists running rooms with their quiz, phase and player count', () => {
  const registry = createRoomRegistry({ clock: fakeClock() });
  const room = registry.create({ ...makeQuiz([Q.quiz()]), title: 'Capitales' }, () => {});
  room.game.addPlayer({ name: 'Léa', avatar: '🦊', color: '#f00' });
  assert.deepEqual(registry.list(), [{ code: room.code, quizTitle: 'Capitales', phase: 'lobby', players: 1, hostToken: room.hostToken }]);
  registry.destroy(room.code);
  assert.deepEqual(registry.list(), []);
});
