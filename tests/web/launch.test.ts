import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchSettings, readLaunch, saveLaunch } from '../../web/src/ui/launch.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('the last launch options are offered again, with safe defaults', () => {
  const s = memory();
  assert.deepEqual(readLaunch(s), { shuffle: false, anonymous: false, teams: false, auto: 0 });
  saveLaunch(s, { shuffle: true, anonymous: true, teams: false, auto: 10 });
  assert.deepEqual(readLaunch(s), { shuffle: true, anonymous: true, teams: false, auto: 10 });
  s.setItem('kl:launch', '{"shuffle":"oui"}');
  assert.deepEqual(readLaunch(s), { shuffle: false, anonymous: false, teams: false, auto: 0 });
  // options saved before auto-advance existed keep working
  s.setItem('kl:launch', '{"shuffle":true,"anonymous":false,"teams":true}');
  assert.deepEqual(readLaunch(s), { shuffle: true, anonymous: false, teams: true, auto: 0 });
  s.setItem('kl:launch', '{"shuffle":true,"anonymous":false,"teams":true,"auto":7}');
  assert.equal(readLaunch(s).auto, 0, '7 s is not one of the delays');
});

test('anonymous means no leaderboard between questions', () => {
  assert.deepEqual(launchSettings({ shuffle: true, anonymous: true, teams: true, auto: 5 }), { shuffleQuestions: true, leaderboard: false, mode: 'teams', autoAdvance: 5 });
  assert.deepEqual(launchSettings({ shuffle: false, anonymous: false, teams: false, auto: 0 }), { shuffleQuestions: false, leaderboard: true, mode: 'solo', autoAdvance: 0 });
});
