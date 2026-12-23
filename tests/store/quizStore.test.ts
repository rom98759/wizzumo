import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createQuizStore, isValidId } from '../../server/store/quizStore.ts';
import { seedExamples } from '../../server/store/seed.ts';
import { validateQuiz } from '../../shared/validation.ts';
import { tempDir } from '../helpers/tempDir.ts';

const tmp = () => tempDir('store');
const EXAMPLES = path.join(import.meta.dirname, '../../examples');

const raw = (title: string) => ({
  title,
  questions: [{ type: 'quiz', question: 'Capitale ?', options: ['Paris', 'Lyon'], correct: [0] }],
});

test('create slugs and dedupes ids', () => {
  const store = createQuizStore(tmp());
  const a = store.create(raw('Soirée Crêpes & Quiz !'));
  const b = store.create(raw('Soirée crêpes, quiz'));
  assert.ok(a.ok && b.ok);
  assert.equal(a.quiz.id, 'soiree-crepes-quiz');
  assert.equal(b.quiz.id, 'soiree-crepes-quiz-2');
  assert.equal(store.get('soiree-crepes-quiz')?.title, 'Soirée Crêpes & Quiz !');
  const c = store.create(raw('!!!'));
  assert.ok(c.ok && isValidId(c.quiz.id));
  assert.deepEqual(
    store.list().map((q) => q.id).sort(),
    [a.quiz.id, b.quiz.id, c.quiz.id].sort(),
  );
  const { updatedAt, first, ...summary } = store.list().find((q) => q.id === a.quiz.id)!;
  assert.equal(typeof updatedAt, 'number');
  // the list draws each quiz's first slide
  assert.deepEqual(first, a.quiz.questions[0]);
  assert.deepEqual(summary, {
    id: a.quiz.id,
    title: 'Soirée Crêpes & Quiz !',
    theme: 'classique',
    dark: false,
    questionCount: 1,
    types: ['quiz'],
    folder: null,
  });
});

test('create rejects invalid quizzes', () => {
  const store = createQuizStore(tmp());
  const r = store.create({ title: '', questions: [] });
  assert.equal(r.ok, false);
  assert.equal(store.list().length, 0);
});

test('update returns issues and keeps file unchanged', () => {
  const dir = tmp();
  const store = createQuizStore(dir);
  const a = store.create(raw('Original'));
  assert.ok(a.ok);
  const file = path.join(dir, 'quizzes', `${a.quiz.id}.json`);
  const before = fs.readFileSync(file, 'utf8');
  const bad = store.update(a.quiz.id, { title: 'X', questions: [{ type: 'quiz', question: '', options: [], correct: [] }] });
  assert.ok(bad && !bad.ok && bad.issues.length > 0);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  const good = store.update(a.quiz.id, raw('Renommé'));
  assert.ok(good && good.ok);
  assert.equal(good.quiz.id, a.quiz.id);
  assert.equal(store.get(a.quiz.id)?.title, 'Renommé');
  assert.equal(store.update('absent', raw('X')), null);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'quizzes')).filter((f) => !f.endsWith('.json')), []);
});

test('remove deletes once', () => {
  const store = createQuizStore(tmp());
  const a = store.create(raw('A'));
  assert.ok(a.ok);
  assert.equal(store.remove(a.quiz.id), true);
  assert.equal(store.remove(a.quiz.id), false);
  assert.equal(store.get(a.quiz.id), null);
});

test('rejects path traversal ids', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'x.json'), JSON.stringify(raw('Secret')));
  const store = createQuizStore(dir);
  assert.equal(store.get('../x'), null);
  assert.equal(store.remove('../x'), false);
  assert.equal(store.update('../x', raw('Y')), null);
  for (const id of ['..', '../x', 'a/b', 'A', '', 'a'.repeat(61), 'a.json']) assert.equal(isValidId(id), false, id);
  assert.equal(isValidId('quiz-2'), true);
  assert.ok(fs.existsSync(path.join(dir, 'x.json')));
});

test('list skips corrupt files', () => {
  const dir = tmp();
  const warnings: string[] = [];
  const store = createQuizStore(dir, (m) => warnings.push(m));
  store.create(raw('Bon'));
  fs.writeFileSync(path.join(dir, 'quizzes', 'casse.json'), '{ pas du json');
  fs.writeFileSync(path.join(dir, 'quizzes', 'invalide.json'), JSON.stringify({ title: 'Sans questions', questions: [] }));
  fs.writeFileSync(path.join(dir, 'quizzes', 'Majuscule.json'), JSON.stringify(raw('Mauvais nom')));
  assert.deepEqual(store.list().map((q) => q.id), ['bon']);
  assert.equal(store.get('casse'), null);
  store.list();
  // each unreadable file is reported once, by name, not on every listing
  assert.equal(warnings.length, 2);
  assert.match(warnings.join('\n'), /casse\.json/);
  assert.match(warnings.join('\n'), /invalide\.json/);
});

test('seed runs once', () => {
  const dir = tmp();
  seedExamples(dir, EXAMPLES);
  const store = createQuizStore(dir);
  const seeded = store.list().map((q) => q.id).sort();
  assert.deepEqual(seeded, ['culture-generale', 'demo-tous-les-types']);
  store.remove('culture-generale');
  seedExamples(dir, EXAMPLES);
  assert.deepEqual(store.list().map((q) => q.id), ['demo-tous-les-types']);
});

test('seed does nothing when quizzes already exist', () => {
  const dir = tmp();
  const store = createQuizStore(dir);
  store.create(raw('Perso'));
  seedExamples(dir, EXAMPLES);
  assert.deepEqual(store.list().map((q) => q.id), ['perso']);
});

test('examples are valid quizzes', () => {
  const files = fs.readdirSync(EXAMPLES).filter((f) => f.endsWith('.json'));
  assert.deepEqual(files.sort(), ['culture-generale.json', 'demo-tous-les-types.json']);
  for (const f of files) {
    const r = validateQuiz(JSON.parse(fs.readFileSync(path.join(EXAMPLES, f), 'utf8')));
    assert.ok(r.ok, `${f}: ${JSON.stringify(!r.ok && r.issues)}`);
    if (f.startsWith('demo')) {
      const types = new Set(r.quiz.questions.map((q) => q.type));
      assert.deepEqual([...types].sort(), ['brainstorm', 'content', 'open', 'order', 'pin', 'poll', 'quiz', 'scale', 'slider', 'true_false', 'word_cloud']);
      assert.ok(r.quiz.questions.length >= 9);
    } else {
      assert.ok(r.quiz.questions.length >= 10);
    }
  }
});

test('a photo used as the board of a pin question counts as used, so it cannot be deleted', () => {
  const store = createQuizStore(tmp());
  const r = store.create({ title: 'Épingles', questions: [{ type: 'pin', question: 'Où est Céline ?', board: { kind: 'image', url: '/uploads/scene.jpg', ratio: 1.5 }, target: { x: 0.2, y: 0.3 } }] });
  assert.ok(r.ok);
  assert.deepEqual(store.mediaUsage().get('/uploads/scene.jpg'), ['Épingles']);
});

test('folders: kept beside the quizzes, never inside them', () => {
  const dir = tmp();
  const store = createQuizStore(dir);
  const a = store.create(raw('Un'));
  const b = store.create(raw('Deux'));
  assert.ok(a.ok && b.ok);
  const file = path.join(dir, 'quizzes', `${a.quiz.id}.json`);
  const before = { text: fs.readFileSync(file, 'utf8'), at: store.list().find((q) => q.id === a.quiz.id)!.updatedAt };
  const folderOf = (id: string, s = store) => s.list().find((q) => q.id === id)?.folder;

  assert.equal(store.setFolder(a.quiz.id, '  Soirée   Noël '), true);
  assert.equal(folderOf(a.quiz.id), 'Soirée Noël');
  assert.equal(folderOf(b.quiz.id), null);
  // moving a quiz is not editing it: same file, same "modified" date
  assert.equal(fs.readFileSync(file, 'utf8'), before.text);
  assert.equal(store.list().find((q) => q.id === a.quiz.id)!.updatedAt, before.at);
  // the same name typed another way is the same folder
  store.setFolder(b.quiz.id, 'soiree noel');
  assert.equal(folderOf(b.quiz.id), 'Soirée Noël');
  // still there after a restart
  assert.equal(folderOf(a.quiz.id, createQuizStore(dir)), 'Soirée Noël');

  store.setFolder(a.quiz.id, null);
  assert.equal(folderOf(a.quiz.id), null);
  assert.equal(store.setFolder('absent', 'X'), false);
  // a deleted quiz does not leave its folder to the next quiz with that id
  store.remove(b.quiz.id);
  store.create(raw('Deux'));
  assert.equal(folderOf(b.quiz.id), null);
});

test('folders: a damaged file is ignored', () => {
  const dir = tmp();
  const store = createQuizStore(dir);
  const a = store.create(raw('Un'));
  assert.ok(a.ok);
  for (const bad of ['{', '[]', 'null', '{"un":3}', '{"un":""}']) {
    fs.writeFileSync(path.join(dir, 'folders.json'), bad);
    assert.equal(store.list()[0]!.folder, null, bad);
  }
});
