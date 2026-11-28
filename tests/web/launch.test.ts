import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchSettings, readLaunch, saveLaunch } from '../../web/src/ui/launch.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('the last launch options are offered again, with safe defaults', () => {
  const s = memory();
  assert.deepEqual(readLaunch(s), { shuffle: false, anonymous: false, teams: false });
  saveLaunch(s, { shuffle: true, anonymous: true, teams: false });
  assert.deepEqual(readLaunch(s), { shuffle: true, anonymous: true, teams: false });
  s.setItem('kl:launch', '{"shuffle":"oui"}');
  assert.deepEqual(readLaunch(s), { shuffle: false, anonymous: false, teams: false });
});

test('anonymous means no leaderboard between questions', () => {
  assert.deepEqual(launchSettings({ shuffle: true, anonymous: true, teams: true }), { shuffleQuestions: true, leaderboard: false, mode: 'teams' });
  assert.deepEqual(launchSettings({ shuffle: false, anonymous: false, teams: false }), { shuffleQuestions: false, leaderboard: true, mode: 'solo' });
});
