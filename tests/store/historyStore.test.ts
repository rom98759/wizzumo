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

const archive = (title: string) => ({ questions: [], players: [], titles: [], answers: [[{ id: 'a', name: title, avatar: '🐱', answer: null, cell: 'none' as const, elapsedMs: null, points: 0 }]] });

test('a game’s full results are kept beside the list, and only for the 100 games listed', () => {
  const dir = tmp();
  const store = createHistoryStore(dir);
  store.add(entry(0));
  for (let i = 1; i <= 101; i++) store.add(entry(i), archive(`r${i}`));
  const list = store.list();
  assert.equal(list[0]?.details, true);
  assert.deepEqual(store.results(list[0]!.id), archive('r101'));
  // the oldest kept game was saved without details
  assert.equal(list.find((e) => e.quizTitle === 'Partie 2')?.details, true);
  assert.equal(createHistoryStore(dir).results(list.at(-1)!.id)?.answers[0]?.[0]?.name, 'r2');
  // results of games that fell out of the list are removed
  assert.equal(fs.readdirSync(path.join(dir, 'history')).length, 100);
});

test('results of an unknown or malformed id are null', () => {
  const dir = tmp();
  const store = createHistoryStore(dir);
  store.add(entry(1));
  assert.equal(store.list()[0]?.details, undefined);
  assert.equal(store.results(store.list()[0]!.id), null);
  assert.equal(store.results('../history'), null);
  assert.equal(store.results('00000000-0000-4000-8000-000000000000'), null);
});
