import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Phase } from '../../shared/protocol.ts';
import { hostAction, nextLabel } from '../../web/src/host/keys.ts';

test('space and enter advance, except an empty lobby', () => {
  assert.equal(hostAction(' ', 'answering', 3), 'next');
  assert.equal(hostAction('Enter', 'reveal', 3), 'next');
  assert.equal(hostAction(' ', 'lobby', 0), null);
  assert.equal(hostAction(' ', 'lobby', 1), 'next');
  assert.equal(hostAction(' ', 'podium', 3), null);
});

test('p pauses only while a question runs, m mutes anywhere', () => {
  assert.equal(hostAction('p', 'reveal', 3), null);
  assert.equal(hostAction('p', 'answering', 3), 'pause');
  assert.equal(hostAction('P', 'reading', 3), 'pause');
  assert.equal(hostAction('m', 'lobby', 0), 'mute');
  assert.equal(hostAction('x', 'lobby', 3), null);
});

test('every phase but the podium has a next label', () => {
  const phases: Phase[] = ['lobby', 'reading', 'answering', 'reveal', 'leaderboard', 'content'];
  for (const p of phases) assert.notEqual(nextLabel(p), '', p);
  assert.equal(nextLabel('podium'), '');
});

test('f toggles full screen anywhere', () => {
  assert.equal(hostAction('f', 'lobby', 0), 'fullscreen');
  assert.equal(hostAction('F', 'podium', 3), 'fullscreen');
  assert.equal(hostAction('n', 'answering', 3), 'nextTrack');
  assert.equal(hostAction('N', 'lobby', 0), 'nextTrack');
});
