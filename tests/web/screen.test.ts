import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenAnnouncement, screenKey } from '../../web/src/ui/screen.ts';

test('each new screen gets its own key, a re-render of the same screen does not', () => {
  const answering = { phase: 'answering', progress: { index: 2, total: 10 }, answered: false, paused: false };
  assert.equal(screenKey(answering), screenKey({ ...answering }));
  assert.notEqual(screenKey(answering), screenKey({ ...answering, answered: true }), 'answering sends the player to a new screen');
  assert.notEqual(screenKey(answering), screenKey({ ...answering, progress: { index: 3, total: 10 } }));
  assert.notEqual(screenKey(answering), screenKey({ ...answering, paused: true }));
  assert.notEqual(screenKey(answering), screenKey({ ...answering, phase: 'reveal' }));
  assert.equal(screenKey({ phase: 'lobby', paused: false }), 'lobby:-:-:false');
});

test('the announcement names the phase and, during questions, which one', () => {
  assert.equal(screenAnnouncement({ phase: 'reveal', progress: { index: 2, total: 10 } }), 'Correction · Question 3 / 10');
  assert.equal(screenAnnouncement({ phase: 'podium' }), 'Podium');
  assert.equal(screenAnnouncement({ phase: 'answering', progress: { index: 0, total: 5 }, paused: true }), 'Pause · Question 1 / 5');
});
