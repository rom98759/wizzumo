import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHistoryStore } from '../../server/store/historyStore.ts';
import { tempDir } from '../helpers/tempDir.ts';

const tmp = () => tempDir('history');

const entry = (n: number) => ({
  quizId: 'q',
  quizTitle: `Partie ${n}`,
  mode: 'solo' as const,
  players: [{ name: 'Alice', avatar: '🐱', score: n, rank: 1, team: null }],
  teams: [],
});

test('history keeps 100 newest, newest first', () => {
  const dir = tmp();
  const store = createHistoryStore(dir);
  for (let i = 1; i <= 105; i++) store.add(entry(i));
  const list = createHistoryStore(dir).list();
  assert.equal(list.length, 100);
  assert.equal(list[0]?.quizTitle, 'Partie 105');
  assert.equal(list.at(-1)?.quizTitle, 'Partie 6');
  assert.ok(list[0]?.id && !Number.isNaN(Date.parse(list[0].playedAt)));
});

test('history survives a corrupt file', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'history.json'), 'pas du json');
  const warnings: string[] = [];
  const store = createHistoryStore(dir, (m) => warnings.push(m));
  assert.deepEqual(store.list(), []);
  store.add(entry(1));
  assert.equal(store.list().length, 1);
  // the unreadable file is kept aside, not overwritten, and the admin is told where
  const kept = fs.readdirSync(dir).filter((f) => f.startsWith('history.corrupt-'));
  assert.equal(kept.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, kept[0]!), 'utf8'), 'pas du json');
  assert.match(warnings.join(), /history\.corrupt-/);
});
