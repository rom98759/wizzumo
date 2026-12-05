import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slideShape } from '../../web/src/host/slideShape.ts';

test('answer tiles and long texts are what push a media beside the question', () => {
  assert.deepEqual(slideShape({ type: 'quiz', question: 'Qui était son mari ?', options: ['a', 'b', 'c', 'd'] }), { tiles: 4, longText: false });
  assert.deepEqual(slideShape({ type: 'true_false', question: 'Vrai ?' }), { tiles: 2, longText: false });
  assert.deepEqual(slideShape({ type: 'slider', question: 'En quelle année ?' }), { tiles: 0, longText: false });
  assert.deepEqual(slideShape({ type: 'content', title: 'Las Vegas', body: 'En 2003…' }), { tiles: 0, longText: true });
  assert.deepEqual(slideShape({ type: 'content', title: 'Las Vegas', body: '  ' }), { tiles: 0, longText: false });
  assert.equal(slideShape({ type: 'open', question: 'x'.repeat(170) }).longText, true);
});

test('a big-media slide leaves the screen to its media: its text never counts as long', () => {
  assert.equal(slideShape({ type: 'content', title: 'Légende', body: 'Un texte resté là quand on a changé de mise en page', layout: 'media' }).longText, false);
});
