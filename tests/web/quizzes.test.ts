import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyTitle, findQuizzes, foldersOf, inFolder, IMPORT_MAX_BYTES, importError, issueLines, modifiedLabel } from '../../web/src/admin/quizzes.ts';

test('issue lines name the place of each problem in plain french', () => {
  assert.deepEqual(
    issueLines([
      { path: 'title', message: 'Ce texte est obligatoire.' },
      { path: 'questions.2.correct', message: 'Il faut au moins une bonne réponse.' },
      { path: '', message: 'Le quiz doit être un objet JSON.' },
    ]),
    ['Titre : Ce texte est obligatoire.', 'Question 3 : Il faut au moins une bonne réponse.', 'Le quiz doit être un objet JSON.'],
  );
});

test('a copy gets a distinct title that still fits the limit', () => {
  assert.equal(copyTitle('Culture générale'), 'Culture générale (copie)');
  const long = 'x'.repeat(100);
  const c = copyTitle(long);
  assert.ok(c.length <= 100);
  assert.ok(c.endsWith(' (copie)'));
});

test('image addresses: web links and uploaded files only', async () => {
  const { imageUrl, uploadError } = await import('../../web/src/admin/quizzes.ts');
  assert.equal(imageUrl('  https://exemple.org/chat.png '), 'https://exemple.org/chat.png');
  assert.equal(imageUrl('http://192.168.1.10/a.jpg'), 'http://192.168.1.10/a.jpg');
  assert.equal(imageUrl('/uploads/abc.png'), '/uploads/abc.png');
  assert.equal(imageUrl('javascript:alert(1)'), null);
  assert.equal(imageUrl('chat.png'), null);
  assert.equal(imageUrl(''), null);
  assert.match(uploadError(413), /8 Mo/);
  assert.match(uploadError(400), /PNG/);
  assert.notEqual(uploadError(0), uploadError(500));
});

test('a past game is summed up by its winner, player or team', async () => {
  const { gameSummary } = await import('../../web/src/admin/quizzes.ts');
  const base = { id: 'h1', quizId: 'q', quizTitle: 'Quiz', playedAt: '2026-11-28T20:00:00.000Z', teams: [] };
  const players = [
    { name: 'Léa', avatar: '🐱', score: 900, rank: 2, team: 'Les Chats' },
    { name: 'Tom', avatar: '🐶', score: 1200, rank: 1, team: 'Les Chiens' },
  ];
  assert.deepEqual(gameSummary({ ...base, mode: 'solo', players }), { players: 2, winner: '🐶 Tom', score: 1200 });
  assert.deepEqual(
    gameSummary({ ...base, mode: 'teams', players, teams: [{ name: 'Les Chats', score: 900, rank: 2 }, { name: 'Les Chiens', score: 1200, rank: 1 }] }),
    { players: 2, winner: 'Les Chiens', score: 1200 },
  );
  assert.deepEqual(gameSummary({ ...base, mode: 'solo', players: [] }), { players: 0, winner: null, score: 0 });
});

test('a failed import says why: too big, server down, or something else', () => {
  assert.match(importError(413), /trop lourd/);
  assert.match(importError(0), /injoignable/);
  assert.equal(importError(500), importError(418));
  assert.ok(IMPORT_MAX_BYTES >= 1_000_000);
});

test('quizzes are found without caring about accents or case, recent first or by title', () => {
  const list = [
    { id: 'a', title: 'Géographie', updatedAt: 1 },
    { id: 'b', title: 'cinéma', updatedAt: 3 },
    { id: 'c', title: 'Histoire de France', updatedAt: 2 },
  ];
  assert.deepEqual(findQuizzes(list, '', 'recent').map((q) => q.id), ['b', 'c', 'a']);
  assert.deepEqual(findQuizzes(list, '', 'title').map((q) => q.id), ['b', 'a', 'c']);
  assert.deepEqual(findQuizzes(list, 'geo', 'recent').map((q) => q.id), ['a']);
  assert.deepEqual(findQuizzes(list, '  CINEMA ', 'recent').map((q) => q.id), ['b']);
});

test('modifiedLabel: hour today and yesterday, day and month this year, the year before that', () => {
  const now = new Date(2026, 11, 6, 19, 40).getTime();
  assert.equal(modifiedLabel(new Date(2026, 11, 6, 9, 5).getTime(), now), 'Modifié aujourd’hui à 09:05');
  assert.equal(modifiedLabel(new Date(2026, 11, 5, 23, 59).getTime(), now), 'Modifié hier à 23:59');
  assert.equal(modifiedLabel(new Date(2026, 2, 14, 12, 0).getTime(), now), 'Modifié le 14 mars');
  assert.equal(modifiedLabel(new Date(2025, 11, 31, 12, 0).getTime(), now), 'Modifié le 31 déc. 2025');
});

test('folders: listed by name with their count, and used as a filter', () => {
  const list = [
    { id: 'a', folder: 'Noël' },
    { id: 'b', folder: null },
    { id: 'c', folder: 'école' },
    { id: 'd', folder: 'Noël' },
  ];
  assert.deepEqual(foldersOf(list), [{ name: 'école', count: 1 }, { name: 'Noël', count: 2 }]);
  assert.deepEqual(inFolder(list, null).map((q) => q.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(inFolder(list, 'Noël').map((q) => q.id), ['a', 'd']);
  // '' = the quizzes that are in no folder
  assert.deepEqual(inFolder(list, '').map((q) => q.id), ['b']);
  // a folder emptied since then shows everything rather than an empty page
  assert.deepEqual(inFolder(list, 'Disparu').map((q) => q.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(inFolder(list.slice(0, 1), '').map((q) => q.id), ['a']);
});
