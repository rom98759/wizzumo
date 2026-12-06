import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../server/http/app.ts';
import { createAuth } from '../../server/http/auth.ts';
import { loadConfig, type Config } from '../../server/config.ts';
import { createQuizStore } from '../../server/store/quizStore.ts';
import { createHistoryStore } from '../../server/store/historyStore.ts';
import { createApi } from '../../mcp/src/api.ts';
import { TOOLS, callTool } from '../../mcp/src/tools.ts';
import { QUIZ_FORMAT } from '../../mcp/src/guide.ts';
import { readConfig } from '../../mcp/src/config.ts';
import { tempDir } from '../helpers/tempDir.ts';

const quiz = {
  title: 'Capitales',
  questions: [{ type: 'quiz', question: 'Capitale de la France ?', options: ['Paris', 'Lyon'], correct: [0] }],
};

async function start(overrides: Partial<Config> = {}) {
  const dataDir = tempDir('mcp');
  const cfg: Config = { ...loadConfig({}), dataDir, ...overrides };
  const app = createApp({ cfg, quizzes: createQuizStore(dataDir), history: createHistoryStore(dataDir), auth: createAuth(cfg), rooms: () => [] });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const close = () =>
    new Promise((r) => {
      server.close(r);
      fs.rmSync(dataDir, { recursive: true, force: true });
    });
  return { baseUrl, close };
}

async function tools(overrides: Partial<Config> = {}, password: string | null = null) {
  const s = await start(overrides);
  const api = createApi({ baseUrl: s.baseUrl, password });
  return { ...s, call: (name: string, args: Record<string, unknown> = {}) => callTool(api, name, args) };
}

const json = (r: { text: string }) => JSON.parse(r.text) as Record<string, unknown>;

test('exposes the five quiz tools, with the quiz format in the create description', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.name),
    ['list_quizzes', 'get_quiz', 'create_quiz', 'update_quiz', 'delete_quiz'],
  );
  const create = TOOLS.find((t) => t.name === 'create_quiz')!;
  assert.ok(create.description.includes(QUIZ_FORMAT));
  for (const type of ['quiz', 'true_false', 'poll', 'content', 'slider', 'open', 'order']) {
    assert.ok(QUIZ_FORMAT.includes(`"${type}"`), `format documents ${type}`);
  }
});

test('create_quiz saves a valid quiz and gives the links to play and edit it', async (t) => {
  const s = await tools();
  t.after(s.close);
  const r = await s.call('create_quiz', { quiz });
  assert.equal(r.isError, false);
  const out = json(r);
  assert.equal(out.id, 'capitales');
  assert.equal(out.playUrl, `${s.baseUrl}/host?quiz=capitales`);
  assert.equal(out.editUrl, `${s.baseUrl}/admin/quiz/capitales`);
});

test('create_quiz returns each validation issue with its path so the model can fix it', async (t) => {
  const s = await tools();
  t.after(s.close);
  const r = await s.call('create_quiz', {
    quiz: { title: 'Cassé', questions: [{ type: 'quiz', question: 'Q ?', options: ['Seule'], correct: [0] }] },
  });
  assert.equal(r.isError, true);
  assert.match(r.text, /questions\.0\.options: Il faut entre 2 et 6 réponses\./);
});

test('list, get, update and delete go through the API', async (t) => {
  const s = await tools();
  t.after(s.close);
  await s.call('create_quiz', { quiz });

  const list = JSON.parse((await s.call('list_quizzes')).text) as { id: string; questionCount: number }[];
  assert.deepEqual(list.map((q) => [q.id, q.questionCount]), [['capitales', 1]]);
  assert.equal('first' in list[0]!, false, 'the thumbnail slide stays out of the AI list');

  const got = json(await s.call('get_quiz', { id: 'capitales' }));
  assert.equal(got.title, 'Capitales');

  const updated = await s.call('update_quiz', { id: 'capitales', quiz: { ...quiz, title: 'Capitales du monde' } });
  assert.equal(updated.isError, false);
  assert.equal(json(await s.call('get_quiz', { id: 'capitales' })).title, 'Capitales du monde');

  assert.equal((await s.call('delete_quiz', { id: 'capitales' })).isError, false);
  const gone = await s.call('get_quiz', { id: 'capitales' });
  assert.equal(gone.isError, true);
  assert.match(gone.text, /No quiz with id "capitales"/);
});

test('logs in with the admin password when the server asks for one', async (t) => {
  const s = await tools({ adminPassword: 'secret' }, 'secret');
  t.after(s.close);
  assert.equal((await s.call('create_quiz', { quiz })).isError, false);
  assert.equal((await s.call('list_quizzes')).isError, false);
});

test('explains a missing or wrong password instead of failing silently', async (t) => {
  const s = await start({ adminPassword: 'secret' });
  t.after(s.close);
  const none = await callTool(createApi({ baseUrl: s.baseUrl, password: null }), 'list_quizzes', {});
  assert.equal(none.isError, true);
  assert.match(none.text, /WIZZUMO_PASSWORD/);
  const wrong = await callTool(createApi({ baseUrl: s.baseUrl, password: 'nope' }), 'list_quizzes', {});
  assert.equal(wrong.isError, true);
  assert.match(wrong.text, /rejected/);
});

test('says which address is unreachable when the server is down', async () => {
  const api = createApi({ baseUrl: 'http://127.0.0.1:9', password: null });
  const r = await callTool(api, 'list_quizzes', {});
  assert.equal(r.isError, true);
  assert.match(r.text, /http:\/\/127\.0\.0\.1:9/);
});

test('rejects missing arguments and unknown tools', async (t) => {
  const s = await tools();
  t.after(s.close);
  const noId = await s.call('get_quiz', {});
  assert.equal(noId.isError, true);
  assert.match(noId.text, /"id"/);
  const noQuiz = await s.call('update_quiz', { id: 'x' });
  assert.equal(noQuiz.isError, true);
  assert.match(noQuiz.text, /"quiz"/);
  assert.equal((await s.call('make_coffee')).isError, true);
});

test('reads the server address and password from the environment or a password file', () => {
  assert.deepEqual(readConfig({}, () => ''), { baseUrl: 'http://localhost:3000', password: null });
  assert.deepEqual(readConfig({ WIZZUMO_URL: 'https://quiz.example.org', WIZZUMO_PASSWORD: 'pw' }, () => ''), {
    baseUrl: 'https://quiz.example.org',
    password: 'pw',
  });
  const files: Record<string, string> = { '/secret': 'from-file\n' };
  assert.equal(readConfig({ WIZZUMO_PASSWORD_FILE: '/secret' }, (p) => files[p]!).password, 'from-file');
});

test('still reads the KAHOOT_* names, the new names first', () => {
  const files: Record<string, string> = { '/old': 'old-file\n' };
  assert.deepEqual(readConfig({ KAHOOT_URL: 'https://old.example.org', KAHOOT_PASSWORD_FILE: '/old' }, (p) => files[p]!), {
    baseUrl: 'https://old.example.org',
    password: 'old-file',
  });
  assert.equal(readConfig({ KAHOOT_URL: 'https://old.example.org', WIZZUMO_URL: 'https://new.example.org' }, () => '').baseUrl, 'https://new.example.org');
});
