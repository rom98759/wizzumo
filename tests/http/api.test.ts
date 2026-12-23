import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import type { AddressInfo } from 'node:net';
import { createApp, type AppDeps } from '../../server/http/app.ts';
import { createAuth } from '../../server/http/auth.ts';
import { loadConfig, type Config } from '../../server/config.ts';
import { createQuizStore } from '../../server/store/quizStore.ts';
import { createHistoryStore } from '../../server/store/historyStore.ts';
import { tempDir } from '../helpers/tempDir.ts';

const quiz = { title: 'Mon quiz', questions: [{ type: 'quiz', question: 'Capitale ?', options: ['Paris', 'Lyon'], correct: [0] }] };
// smallest valid PNG header bytes are enough: the server trusts the declared type only for the extension
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

async function start(overrides: Partial<Config> = {}, rooms: AppDeps['rooms'] = () => []) {
  const dataDir = tempDir('http');
  const cfg: Config = { ...loadConfig({}), dataDir, ...overrides };
  const app = createApp({ cfg, quizzes: createQuizStore(dataDir), history: createHistoryStore(dataDir), auth: createAuth(cfg), rooms });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let cookie = '';
  const call = async (method: string, url: string, body?: unknown, headers: Record<string, string> = {}) => {
    const init: RequestInit = { method, headers: { ...headers, ...(cookie ? { cookie } : {}) } };
    if (body instanceof FormData) init.body = body;
    else if (body !== undefined) {
      init.body = JSON.stringify(body);
      (init.headers as Record<string, string>)['content-type'] = 'application/json';
    }
    const res = await fetch(base + url, init);
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0] ?? '';
    return res;
  };
  return { call, dataDir, close: () => new Promise((r) => server.close(r)) };
}

test('without password everything is open', async (t) => {
  const s = await start({ adminPassword: null });
  t.after(s.close);
  assert.deepEqual(await (await s.call('GET', '/api/session')).json(), { authRequired: false, authenticated: true });
  const created = await s.call('POST', '/api/quizzes', quiz);
  assert.equal(created.status, 201);
  const { id } = (await created.json()) as { id: string };
  assert.equal((await s.call('GET', `/api/quizzes/${id}`)).status, 200);
  const list = (await (await s.call('GET', '/api/quizzes')).json()) as unknown[];
  assert.equal(list.length, 1);
  assert.equal((await s.call('GET', '/api/history')).status, 200);
  assert.equal((await s.call('GET', '/api/history/00000000-0000-4000-8000-000000000000/results')).status, 404);
});

test('with password writes need the cookie', async (t) => {
  const s = await start({ adminPassword: 'sapin-2026' });
  t.after(s.close);
  assert.deepEqual(await (await s.call('GET', '/api/session')).json(), { authRequired: true, authenticated: false });
  assert.equal((await s.call('POST', '/api/quizzes', quiz)).status, 401);
  assert.equal((await s.call('GET', '/api/quizzes')).status, 401);
  assert.equal((await s.call('GET', '/api/history/00000000-0000-4000-8000-000000000000/results')).status, 401);
  assert.equal((await s.call('POST', '/api/login', { password: 'faux' })).status, 401);
  const login = await s.call('POST', '/api/login', { password: 'sapin-2026' });
  assert.equal(login.status, 204);
  assert.match(login.headers.get('set-cookie') ?? '', /kl_session=.*HttpOnly.*SameSite=Lax/i);
  assert.equal((await s.call('POST', '/api/quizzes', quiz)).status, 201);
  assert.equal((await s.call('POST', '/api/logout')).status, 204);
  assert.equal((await s.call('GET', '/api/quizzes')).status, 401);
});

test('forged or expired session cookies are refused', () => {
  const cfg: Config = { ...loadConfig({}), adminPassword: 'x', sessionSecret: 'secret' };
  const auth = createAuth(cfg);
  const good = auth.sessionCookie().split(';')[0]!;
  assert.equal(auth.isAuthed(good), true);
  const [, value] = good.split('=');
  const [exp, sig] = value!.split('.');
  assert.equal(auth.isAuthed(`kl_session=${Number(exp) + 1}.${sig}`), false);
  assert.equal(auth.isAuthed(`kl_session=${exp}.${'0'.repeat(64)}`), false);
  assert.equal(auth.isAuthed('kl_session=garbage'), false);
  assert.equal(auth.isAuthed(undefined), false);
  const other = createAuth({ ...cfg, sessionSecret: 'other' });
  assert.equal(other.isAuthed(good), false);
});

test('login is rate limited', async (t) => {
  const s = await start({ adminPassword: 'sapin-2026' });
  t.after(s.close);
  for (let i = 0; i < 5; i++) assert.equal((await s.call('POST', '/api/login', { password: 'non' })).status, 401);
  assert.equal((await s.call('POST', '/api/login', { password: 'sapin-2026' })).status, 429);
});

test('invalid quiz returns 400 with issues', async (t) => {
  const s = await start();
  t.after(s.close);
  const res = await s.call('POST', '/api/quizzes', { title: '', questions: [] });
  assert.equal(res.status, 400);
  const body = (await res.json()) as { issues: unknown[] };
  assert.ok(body.issues.length > 0);
  assert.equal((await s.call('PUT', '/api/quizzes/absent', quiz)).status, 404);
  assert.equal((await s.call('GET', '/api/quizzes/..%2Fx')).status, 404);
  assert.equal((await s.call('DELETE', '/api/quizzes/absent')).status, 404);
  const bad = await s.call('POST', '/api/quizzes', undefined, { 'content-type': 'application/json' });
  assert.equal(bad.status, 400);
  const broken = await fetch(`${(await s.call('GET', '/api/session')).url.replace('/api/session', '')}/api/quizzes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{ pas du json',
  });
  assert.equal(broken.status, 400);
  assert.ok(((await broken.json()) as { error: string }).error);
});

test('update and delete', async (t) => {
  const s = await start();
  t.after(s.close);
  const { id } = (await (await s.call('POST', '/api/quizzes', quiz)).json()) as { id: string };
  const put = await s.call('PUT', `/api/quizzes/${id}`, { ...quiz, title: 'Renommé' });
  assert.equal(put.status, 200);
  assert.equal(((await put.json()) as { title: string }).title, 'Renommé');
  assert.equal((await s.call('DELETE', `/api/quizzes/${id}`)).status, 204);
  assert.equal((await s.call('GET', `/api/quizzes/${id}`)).status, 404);
});

test('export then import round-trips', async (t) => {
  const s = await start();
  t.after(s.close);
  const { id } = (await (await s.call('POST', '/api/quizzes', quiz)).json()) as { id: string };
  const exp = await s.call('GET', `/api/quizzes/${id}/export`);
  assert.equal(exp.status, 200);
  assert.match(exp.headers.get('content-disposition') ?? '', /attachment; filename="mon-quiz\.json"/);
  const exported = (await exp.json()) as Record<string, unknown>;
  assert.equal('id' in exported, false);
  const imp = await s.call('POST', '/api/quizzes/import', exported);
  assert.equal(imp.status, 201);
  const imported = (await imp.json()) as { id: string; title: string; questions: unknown[] };
  assert.equal(imported.id, 'mon-quiz-2');
  assert.deepEqual(imported.questions, (await (await s.call('GET', `/api/quizzes/${id}`)).json() as { questions: unknown[] }).questions);
});

test('upload accepts png and rejects svg', async (t) => {
  const s = await start();
  t.after(s.close);
  const png = new FormData();
  png.append('image', new Blob([PNG], { type: 'image/png' }), 'chat.png');
  const ok = await s.call('POST', '/api/media', png);
  assert.equal(ok.status, 201);
  const { url } = (await ok.json()) as { url: string };
  assert.match(url, /^\/uploads\/[0-9a-f-]+\.png$/);
  const served = await s.call('GET', url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
  const list = (await (await s.call('GET', '/api/media')).json()) as { url: string }[];
  assert.deepEqual(list.map((m) => m.url), [url]);

  const svg = new FormData();
  svg.append('image', new Blob(['<svg onload="alert(1)"/>'], { type: 'image/svg+xml' }), 'x.svg');
  const rejected = await s.call('POST', '/api/media', svg);
  assert.equal(rejected.status, 400);
  assert.deepEqual(fs.readdirSync(path.join(s.dataDir, 'uploads')).length, 1);
});

test('upload accepts real video and audio files and says what each is', async (t) => {
  const s = await start();
  t.after(s.close);
  const send = async (bytes: Uint8Array<ArrayBuffer>, type: string, name: string) => {
    const f = new FormData();
    f.append('image', new Blob([bytes], { type }), name);
    return s.call('POST', '/api/media', f);
  };
  const mp4 = new Uint8Array([0, 0, 0, 0x18, ...Buffer.from('ftypisom'), 0, 0, 0, 0]);
  const mp3 = new Uint8Array([...Buffer.from('ID3'), 4, 0, 0, 0, 0, 0, 0, 0, 0]);
  const video = await send(mp4, 'video/mp4', 'clip.mp4');
  assert.equal(video.status, 201);
  const v = (await video.json()) as { url: string; type: string };
  assert.equal(v.type, 'video');
  assert.match(v.url, /\.mp4$/);
  const audio = await send(mp3, 'audio/mpeg', 'son.mp3');
  assert.equal(audio.status, 201);
  assert.equal(((await audio.json()) as { type: string }).type, 'audio');
  // a video seeks by asking for byte ranges
  const part = await s.call('GET', v.url, undefined, { range: 'bytes=0-3' });
  assert.equal(part.status, 206);
  const list = (await (await s.call('GET', '/api/media')).json()) as { type: string }[];
  assert.deepEqual(list.map((m) => m.type).sort(), ['audio', 'video']);
  assert.equal((await send(mp3, 'video/mp4', 'faux.mp4')).status, 400);
});

test('an image over 8 MB is refused even though videos may be bigger', async (t) => {
  const s = await start();
  t.after(s.close);
  const big = new Uint8Array(9 * 1024 * 1024);
  big.set(PNG);
  const f = new FormData();
  f.append('image', new Blob([big], { type: 'image/png' }), 'big.png');
  assert.equal((await s.call('POST', '/api/media', f)).status, 413);
  assert.deepEqual(fs.readdirSync(path.join(s.dataDir, 'uploads')), []);
});

test('upload needs the admin cookie when a password is set', async (t) => {
  const s = await start({ adminPassword: 'x' });
  t.after(s.close);
  const png = new FormData();
  png.append('image', new Blob([PNG], { type: 'image/png' }), 'chat.png');
  assert.equal((await s.call('POST', '/api/media', png)).status, 401);
});

test('spa fallback serves index for /host/remote', async (t) => {
  const webDir = tempDir('web');
  fs.writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>KL</title>');
  const s = await start({ webDir });
  t.after(s.close);
  for (const p of ['/', '/host', '/host/remote', '/admin', '/admin/quiz/abc']) {
    const res = await s.call('GET', p);
    assert.equal(res.status, 200, p);
    assert.match(await res.text(), /<title>KL<\/title>/);
  }
  assert.equal((await s.call('GET', '/api/nope')).status, 404);
  assert.equal((await s.call('GET', '/nope.js')).status, 404);
  // a mistyped page address gets the app's "page not found" screen, with a 404 status
  const page = await s.call('GET', '/rejoindre', undefined, { accept: 'text/html' });
  assert.equal(page.status, 404);
  assert.match(await page.text(), /<title>KL<\/title>/);
  assert.match((await s.call('GET', '/api/nope', undefined, { accept: 'text/html' })).headers.get('content-type') ?? '', /json/);
});

test('running games are listed for the admin, with the link to drive each one from a phone', async (t) => {
  const room = { code: '482913', quizTitle: 'Capitales', phase: 'lobby' as const, players: 3, hostToken: 'tok' };
  const s = await start({ adminPassword: 'x' }, () => [room]);
  t.after(s.close);
  assert.equal((await s.call('GET', '/api/rooms')).status, 401);
  await s.call('POST', '/api/login', { password: 'x' });
  assert.deepEqual(await (await s.call('GET', '/api/rooms')).json(), [
    { code: '482913', quizTitle: 'Capitales', phase: 'lobby', players: 3, remotePath: '/host/remote#code=482913&token=tok' },
  ]);
});

test('ending a game needs the admin and names the room', async (t) => {
  const ended: string[] = [];
  const dataDir = tempDir('http');
  const cfg: Config = { ...loadConfig({}), dataDir, adminPassword: 'x' };
  const app = createApp({ cfg, quizzes: createQuizStore(dataDir), history: createHistoryStore(dataDir), auth: createAuth(cfg), rooms: () => [], endRoom: (code) => (code === '482913' ? (ended.push(code), true) : false) });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => void server.close());
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  assert.equal((await fetch(`${base}/api/rooms/482913`, { method: 'DELETE' })).status, 401);
  const login = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'x' }) });
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  assert.equal((await fetch(`${base}/api/rooms/111111`, { method: 'DELETE', headers: { cookie } })).status, 404);
  assert.equal((await fetch(`${base}/api/rooms/482913`, { method: 'DELETE', headers: { cookie } })).status, 204);
  assert.deepEqual(ended, ['482913']);
});

test('pages cannot be framed and only run their own scripts', async (t) => {
  const s = await start();
  t.after(s.close);
  const res = await s.call('GET', '/api/session');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  const csp = res.headers.get('content-security-policy') ?? '';
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test('the session cookie is Secure behind an HTTPS proxy only', async (t) => {
  const s = await start({ adminPassword: 'x', trustProxy: 1 });
  t.after(s.close);
  const plain = await s.call('POST', '/api/login', { password: 'x' });
  assert.doesNotMatch(plain.headers.get('set-cookie') ?? '', /Secure/);
  const https = await s.call('POST', '/api/login', { password: 'x' }, { 'x-forwarded-proto': 'https' });
  assert.match(https.headers.get('set-cookie') ?? '', /; Secure/);
});

test('a save based on an outdated copy is refused instead of overwriting the newer one', async (t) => {
  const s = await start({ adminPassword: null });
  t.after(s.close);
  const created = await s.call('POST', '/api/quizzes', quiz);
  const { id } = (await created.json()) as { id: string };
  const v1 = created.headers.get('etag');
  assert.ok(v1, 'create gives the version');
  assert.equal((await s.call('GET', `/api/quizzes/${id}`)).headers.get('etag'), v1);

  // first tab saves on top of v1
  const first = await s.call('PUT', `/api/quizzes/${id}`, { ...quiz, title: 'Onglet 1' }, { 'if-match': v1 });
  assert.equal(first.status, 200);
  const v2 = first.headers.get('etag');
  assert.ok(v2 && v2 !== v1);

  // second tab still holds v1: refused, and told what the server has now
  const second = await s.call('PUT', `/api/quizzes/${id}`, { ...quiz, title: 'Onglet 2' }, { 'if-match': v1 });
  assert.equal(second.status, 409);
  assert.equal(second.headers.get('etag'), v2);
  assert.equal(((await second.json()) as { quiz: { title: string } }).quiz.title, 'Onglet 1');
  assert.equal(((await (await s.call('GET', `/api/quizzes/${id}`)).json()) as { title: string }).title, 'Onglet 1');

  // without If-Match (MCP, scripts) the save goes through as before
  assert.equal((await s.call('PUT', `/api/quizzes/${id}`, { ...quiz, title: 'Script' })).status, 200);
});

test('a file that only claims to be an image is refused and not kept', async (t) => {
  const s = await start();
  t.after(s.close);
  const fake = new FormData();
  fake.append('image', new Blob(['<html>pas une image</html>'], { type: 'image/png' }), 'faux.png');
  assert.equal((await s.call('POST', '/api/media', fake)).status, 400);
  assert.deepEqual(fs.readdirSync(path.join(s.dataDir, 'uploads')), []);
});

test('an image can be deleted unless a quiz still shows it', async (t) => {
  const s = await start();
  t.after(s.close);
  const up = async () => {
    const f = new FormData();
    f.append('image', new Blob([PNG], { type: 'image/png' }), 'chat.png');
    return ((await (await s.call('POST', '/api/media', f)).json()) as { url: string }).url;
  };
  const used = await up();
  const free = await up();
  const withImage = { ...quiz, questions: [{ ...quiz.questions[0], media: { type: 'image', url: used } }] };
  await s.call('POST', '/api/quizzes', withImage);

  const list = (await (await s.call('GET', '/api/media')).json()) as { url: string; usedBy: string[] }[];
  assert.deepEqual(list.find((m) => m.url === used)?.usedBy, ['Mon quiz']);
  assert.deepEqual(list.find((m) => m.url === free)?.usedBy, []);

  const refused = await s.call('DELETE', `/api/media/${used.split('/').pop()}`);
  assert.equal(refused.status, 409);
  assert.deepEqual(((await refused.json()) as { usedBy: string[] }).usedBy, ['Mon quiz']);
  assert.equal((await s.call('DELETE', `/api/media/${free.split('/').pop()}`)).status, 204);
  assert.equal((await s.call('GET', free)).status, 404);
  assert.equal((await s.call('DELETE', '/api/media/..%2Fquizzes%2Fmon-quiz.json')).status, 404);
});

test('the quiz list tells when each quiz was last changed', async (t) => {
  const s = await start();
  t.after(s.close);
  await s.call('POST', '/api/quizzes', quiz);
  const [q] = (await (await s.call('GET', '/api/quizzes')).json()) as { updatedAt: number }[];
  assert.ok(typeof q!.updatedAt === 'number' && Math.abs(Date.now() - q!.updatedAt) < 60_000);
});

test('an import over the size limit answers 413, not a network failure', async (t) => {
  const s = await start();
  t.after(s.close);
  const big = { ...quiz, filler: 'x'.repeat(1_100_000) };
  assert.equal((await s.call('POST', '/api/quizzes/import', big)).status, 413);
});

test('the server proposes an address for the players, admin only', async (t) => {
  const s = await start({ adminPassword: 'x' });
  t.after(s.close);
  assert.equal((await s.call('GET', '/api/network')).status, 401);
  await s.call('POST', '/api/login', { password: 'x' });
  const r = (await (await s.call('GET', '/api/network')).json()) as { base: string | null; candidates: string[] };
  assert.ok(Array.isArray(r.candidates));
});

test('the proposed address uses the port the server really listens on', async (t) => {
  const s = await start({ port: 0 });
  t.after(s.close);
  const r = (await (await s.call('GET', '/api/network')).json()) as { candidates: string[] };
  for (const c of r.candidates) assert.doesNotMatch(c, /:0$/);
});

test('a quiz is put in a folder, and taken out', async (t) => {
  const s = await start({ adminPassword: null });
  t.after(s.close);
  const { id } = (await (await s.call('POST', '/api/quizzes', quiz)).json()) as { id: string };
  const folder = async () => ((await (await s.call('GET', '/api/quizzes')).json()) as { folder: string | null }[])[0]!.folder;
  assert.equal((await s.call('PUT', `/api/quizzes/${id}/folder`, { folder: 'Famille' })).status, 204);
  assert.equal(await folder(), 'Famille');
  for (const bad of [{}, { folder: 3 }, { folder: '   ' }, { folder: 'x'.repeat(41) }]) {
    assert.equal((await s.call('PUT', `/api/quizzes/${id}/folder`, bad)).status, 400);
  }
  assert.equal(await folder(), 'Famille');
  assert.equal((await s.call('PUT', '/api/quizzes/absent/folder', { folder: 'Famille' })).status, 404);
  assert.equal((await s.call('PUT', `/api/quizzes/${id}/folder`, { folder: null })).status, 204);
  assert.equal(await folder(), null);
});

test('folders need the admin cookie', async (t) => {
  const s = await start({ adminPassword: 'sapin-2026' });
  t.after(s.close);
  assert.equal((await s.call('PUT', '/api/quizzes/x/folder', { folder: 'A' })).status, 401);
});

test('built files: sent compressed when the browser accepts it, hashed ones kept for good', async (t) => {
  const webDir = tempDir('web');
  fs.mkdirSync(path.join(webDir, 'assets'));
  fs.mkdirSync(path.join(webDir, 'maps'));
  const js = 'console.log("salut");'.repeat(50);
  fs.writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>KL</title>');
  fs.writeFileSync(path.join(webDir, 'assets/app-1a2b.js'), js);
  fs.writeFileSync(path.join(webDir, 'assets/app-1a2b.js.gz'), gzipSync(js));
  fs.writeFileSync(path.join(webDir, 'assets/plain-3c4d.css'), 'a{}');
  fs.writeFileSync(path.join(webDir, 'maps/france.svg'), '<svg/>');
  const s = await start({ webDir });
  t.after(s.close);

  const zipped = await s.call('GET', '/assets/app-1a2b.js', undefined, { 'accept-encoding': 'gzip' });
  assert.equal(zipped.headers.get('content-encoding'), 'gzip');
  assert.match(zipped.headers.get('content-type') ?? '', /javascript/);
  assert.match(zipped.headers.get('cache-control') ?? '', /immutable/);
  assert.match(zipped.headers.get('vary') ?? '', /Accept-Encoding/i);
  assert.equal(zipped.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await zipped.text(), js);

  const raw = await s.call('GET', '/assets/app-1a2b.js', undefined, { 'accept-encoding': 'identity' });
  assert.equal(raw.headers.get('content-encoding'), null);
  assert.equal(await raw.text(), js);
  // no compressed copy: the file itself, and it can still be cached
  const css = await s.call('GET', '/assets/plain-3c4d.css', undefined, { 'accept-encoding': 'gzip' });
  assert.equal(css.headers.get('content-encoding'), null);
  assert.match(css.headers.get('cache-control') ?? '', /immutable/);
  // names that never change must not be kept for good, and the page itself is always checked
  assert.equal((await s.call('GET', '/maps/france.svg')).headers.get('cache-control'), 'public, max-age=86400');
  assert.equal((await s.call('GET', '/')).headers.get('cache-control'), 'public, max-age=0');
  assert.equal((await s.call('GET', '/assets/absent.js', undefined, { 'accept-encoding': 'gzip' })).status, 404);
  assert.equal((await s.call('GET', '/assets/..%2f..%2fpackage.js')).status, 404);
});
