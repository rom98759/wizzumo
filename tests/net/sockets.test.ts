import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { createServer, type ServerOverrides } from '../../server/createServer.ts';
import { loadConfig, type Config } from '../../server/config.ts';
import { createQuizStore } from '../../server/store/quizStore.ts';
import type { CloseReason, HostView, PlayerView } from '../../shared/protocol.ts';
import { tempDir } from '../helpers/tempDir.ts';

type View = HostView | PlayerView;
type Client = Socket & { views: View[]; closedWith: CloseReason | null };

const QUIZ = {
  title: 'Réseau',
  questions: [
    { type: 'quiz', question: 'Première ?', options: ['Oui', 'Non'], correct: [0], readTime: 0, timeLimit: 30 },
    { type: 'quiz', question: 'Seconde ?', options: ['Oui', 'Non'], correct: [0], readTime: 0, timeLimit: 30 },
  ],
};

async function boot(cfgOverrides: Partial<Config> = {}, overrides: ServerOverrides = {}) {
  const dataDir = tempDir('net');
  const webDir = tempDir('web');
  const cfg: Config = { ...loadConfig({}), dataDir, webDir, port: 0, publicUrl: null, ...cfgOverrides };
  const created = createQuizStore(dataDir).create(QUIZ);
  assert.ok(created.ok);
  const srv = await createServer(cfg, overrides);
  const clients: Client[] = [];
  const client = (cookie?: string): Promise<Client> => {
    const s = io(srv.url, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: cookie ? { cookie } : {},
    }) as Client;
    s.views = [];
    s.closedWith = null;
    s.on('view', (v: View) => s.views.push(v));
    s.on('closed', (r: { reason: CloseReason }) => (s.closedWith = r.reason));
    s.on('ping', (ack: (pong: true) => void) => ack(true));
    clients.push(s);
    return new Promise((resolve, reject) => {
      s.once('connect', () => resolve(s));
      s.once('connect_error', reject);
    });
  };
  const close = async () => {
    for (const c of clients) c.disconnect();
    await srv.close();
  };
  return { srv, cfg, client, close, quizId: created.quiz.id };
}

async function until<T>(fn: () => T | undefined | null | false | Promise<T | undefined | null | false>, ms = 2000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 10));
  }
}

const lastView = (c: Client) => c.views.at(-1);
const viewIn = (c: Client, phase: View['phase']) => until(() => c.views.findLast((v) => v.phase === phase));

// acks are checked field by field in each test
type Res = any;
const call = (c: Client, event: string, payload?: unknown): Promise<Res> =>
  payload === undefined ? c.timeout(2000).emitWithAck(event) : c.timeout(2000).emitWithAck(event, payload);

async function hostWithPlayer(b: Awaited<ReturnType<typeof boot>>) {
  const host = await b.client();
  const created = await call(host, 'host:create', { quizId: b.quizId, origin: 'http://localhost:3000' });
  assert.equal(created.ok, true, JSON.stringify(created));
  const player = await b.client();
  const joined = await call(player, 'player:join', { code: created.code, name: 'Alice', avatar: '🐱', color: '#ff0000' });
  assert.equal(joined.ok, true, JSON.stringify(joined));
  return { host, player, created, joined };
}

test('host creates a room and players join with 6 digit code', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  assert.match(created.code, /^\d{6}$/);
  // the TV draws the QR itself, in the theme's colours: it gets the grid of modules
  assert.ok(created.qr.size >= 21);
  assert.match(created.qr.bits, /^[01]+$/);
  assert.equal(created.qr.bits.length, created.qr.size ** 2);
  assert.ok(created.joinUrl.endsWith(`/?code=${created.code}`));
  assert.ok(created.remoteUrl.includes(`/host/remote#code=${created.code}&token=`));
  assert.equal(typeof created.joinUrlCertain, 'boolean');
  const lobby = await until(() => host.views.findLast((v) => v.phase === 'lobby' && 'players' in v && v.players.length === 1));
  assert.equal((lobby as HostView).players[0]?.name, 'Alice');
  const pv = await viewIn(player, 'lobby');
  assert.equal((pv as PlayerView).me.name, 'Alice');
});

test('public url is used for the join link', async (t) => {
  const b = await boot({ publicUrl: 'https://quiz.example.org/' });
  t.after(b.close);
  const host = await b.client();
  const created = await call(host, 'host:create', { quizId: b.quizId, origin: 'http://localhost:3000' });
  assert.equal(created.joinUrl, `https://quiz.example.org/?code=${created.code}`);
  assert.equal(created.joinUrlCertain, true);
  const changed = await call(host, 'host:setJoinBase', { base: 'http://192.168.1.50:3000/' });
  assert.equal(changed.joinUrl, `http://192.168.1.50:3000/?code=${created.code}`);
  assert.equal((await call(host, 'host:setJoinBase', { base: 'javascript:alert(1)' })).ok, false);
  // a corrected address can be corrected again (typo), then put back to the detected one
  const again = await call(host, 'host:setJoinBase', { base: 'http://192.168.1.51:3000' });
  assert.equal(again.joinUrl, `http://192.168.1.51:3000/?code=${created.code}`);
  const auto = await call(host, 'host:setJoinBase', { base: '' });
  assert.equal(auto.joinUrl, `https://quiz.example.org/?code=${created.code}`);
});

test('the address corrected on this screen is reused by its next games', async (t) => {
  const b = await boot();
  t.after(b.close);
  const host = await b.client();
  const created = await call(host, 'host:create', { quizId: b.quizId, origin: 'http://localhost:3000', joinBase: 'http://192.168.1.50:3000/' });
  assert.equal(created.joinUrl, `http://192.168.1.50:3000/?code=${created.code}`);
  assert.equal(created.joinUrlCertain, true);
  const bad = await call(host, 'host:create', { quizId: b.quizId, origin: 'http://192.168.1.9:3000', joinBase: 'javascript:alert(1)' });
  assert.equal(bad.joinUrl, `http://192.168.1.9:3000/?code=${bad.code}`, 'an unusable saved address falls back to detection');
});

test('host create requires auth when password set', async (t) => {
  const b = await boot({ adminPassword: 'sapin' });
  t.after(b.close);
  const anon = await b.client();
  assert.deepEqual(await call(anon, 'host:create', { quizId: b.quizId, origin: 'x' }), { ok: false, error: 'auth' });
  const res = await fetch(`${b.srv.url}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'sapin' }) });
  const cookie = res.headers.get('set-cookie')!.split(';')[0]!;
  const admin = await b.client(cookie);
  assert.equal((await call(admin, 'host:create', { quizId: b.quizId, origin: 'x' })).ok, true);
});

test('remote controller receives host views and can advance', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, created } = await hostWithPlayer(b);
  const remote = await b.client();
  assert.equal((await call(remote, 'host:attach', { code: created.code, hostToken: 'wrong', role: 'remote' })).ok, false);
  const attached = await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  assert.equal(attached.ok, true);
  assert.equal(attached.joinUrl, created.joinUrl);
  await viewIn(remote, 'lobby');
  remote.emit('host:next', { expected: 'lobby' });
  await viewIn(host, 'answering');
  await viewIn(remote, 'answering');
  // a player socket cannot drive the game
  const intruder = await b.client();
  intruder.emit('host:next', { expected: 'answering' });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(lastView(host)?.phase, 'answering');
});

test('an address corrected on the TV reaches the remote, never the players', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const remote = await b.client();
  await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  const got: { joinUrl: string }[] = [];
  let leaked = false;
  remote.on('join', (j: { joinUrl: string }) => got.push(j));
  player.on('join', () => (leaked = true));
  assert.equal((await call(host, 'host:setJoinBase', { base: 'http://192.168.1.20:3000' })).ok, true);
  assert.ok(await until(() => got.length === 1));
  assert.equal(got[0]!.joinUrl, `http://192.168.1.20:3000/?code=${created.code}`);
  assert.equal(leaked, false);
});

test('player attach resumes with current view', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created, joined } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  player.disconnect();
  await until(() => host.views.findLast((v) => 'players' in v && v.players[0]?.connected === false));
  const again = await b.client();
  assert.equal((await call(again, 'player:attach', { code: created.code, playerId: joined.playerId, token: 'nope' })).ok, false);
  assert.equal((await call(again, 'player:attach', { code: created.code, playerId: joined.playerId, token: joined.token })).ok, true);
  const v = (await viewIn(again, 'answering')) as PlayerView;
  assert.equal(v.me.id, joined.playerId);
  await until(() => host.views.findLast((x) => 'players' in x && x.players[0]?.connected === true));
});

test('a second tab takes over the player session', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created, joined } = await hostWithPlayer(b);
  const tab2 = await b.client();
  assert.equal((await call(tab2, 'player:attach', { code: created.code, playerId: joined.playerId, token: joined.token })).ok, true);
  player.disconnect();
  await new Promise((r) => setTimeout(r, 50));
  const v = host.views.findLast((x) => 'players' in x) as HostView;
  assert.equal(v.players[0]?.connected, true);
});

test('room closes after last controller leaves', async (t) => {
  const b = await boot({}, { graceMs: 100 });
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  host.disconnect();
  assert.equal(await until(() => player.closedWith), 'hostLeft');
  const late = await b.client();
  assert.deepEqual(await call(late, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'screen' }), { ok: false, error: 'session' });
});

test('the admin can end a running game from the list: everyone is told and the room is gone', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  assert.equal((await fetch(`${b.srv.url}/api/rooms/000000`, { method: 'DELETE' })).status, 404);
  assert.equal((await fetch(`${b.srv.url}/api/rooms/${created.code}`, { method: 'DELETE' })).status, 204);
  assert.equal(await until(() => player.closedWith), 'hostLeft');
  assert.equal(await until(() => host.closedWith), 'hostLeft');
  assert.deepEqual(await (await fetch(`${b.srv.url}/api/rooms`)).json(), []);
  assert.equal((await fetch(`${b.srv.url}/api/rooms/${created.code}`, { method: 'DELETE' })).status, 404);
});

test('controller coming back within grace keeps the room', async (t) => {
  const b = await boot({}, { graceMs: 300 });
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  host.disconnect();
  const back = await b.client();
  assert.equal((await call(back, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'screen' })).ok, true);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(player.closedWith, null);
});

test('host end and kick close the right sockets', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const bob = await b.client();
  const j = await call(bob, 'player:join', { code: created.code, name: 'Bob', avatar: '🐶', color: '#00ff00' });
  host.emit('host:kick', { playerId: j.playerId });
  assert.equal(await until(() => bob.closedWith), 'kicked');
  assert.equal(player.closedWith, null);
  host.emit('host:end');
  assert.equal(await until(() => player.closedWith), 'hostLeft');
});

test('wrong codes are limited per phone, and more loosely per ip (a whole room shares one wifi)', async (t) => {
  const b = await boot();
  t.after(b.close);
  const c = await b.client();
  const join = (device?: string) => call(c, 'player:join', { code: '000000', name: 'X', avatar: '🐱', color: '#ff0000', device });
  for (let i = 0; i < 6; i++) assert.deepEqual(await join('phone-a'), { ok: false, error: 'code' });
  assert.deepEqual(await join('phone-a'), { ok: false, error: 'rate' });
  // other phones on the same wifi still get their typos answered
  for (let i = 0; i < 6; i++) assert.deepEqual(await join(`phone-${i}`), { ok: false, error: 'code' });
  // without a phone id only the ip limit holds: 20 a minute
  const left = [];
  for (let i = 0; i < 10; i++) left.push((await join()).error);
  assert.deepEqual(left.slice(0, 6), Array(6).fill('code'));
  assert.equal(left.at(-1), 'rate');
});

test('malformed payloads are answered, not crashed on', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { player, host } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  assert.equal((await call(player, 'player:answer', null)).ok, false);
  assert.equal((await call(player, 'player:answer', { questionIndex: 0, answer: 'x' })).ok, false);
  assert.equal((await call(player, 'player:answer', { questionIndex: 0, answer: { choices: 'x' } })).ok, false);
  assert.equal((await call(player, 'player:join', 42)).ok, false);
  host.emit('host:next', 'nope');
  host.emit('host:settings', null);
  assert.equal((await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } })).ok, true);
});

test('answer ack is ok and duplicate is rejected', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const bob = await b.client();
  await call(bob, 'player:join', { code: created.code, name: 'Bob', avatar: '🐶', color: '#00ff00' });
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  assert.deepEqual(await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } }), { ok: true });
  assert.deepEqual(await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [1] } }), { ok: false, error: 'duplicate' });
  const v = (await until(() => player.views.findLast((x) => x.phase === 'answering' && 'answered' in x && x.answered === true))) as PlayerView;
  assert.equal(v.phase, 'answering');
});

test('game keeps its quiz snapshot', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player } = await hostWithPlayer(b);
  const api = (method: string, body?: unknown) =>
    fetch(`${b.srv.url}/api/quizzes/${b.quizId}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  assert.equal((await api('PUT', { ...QUIZ, questions: [{ ...QUIZ.questions[0], question: 'Modifiée ?' }] })).status, 200);
  assert.equal((await api('DELETE')).status, 204);
  host.emit('host:next', { expected: 'lobby' });
  const v = (await viewIn(player, 'answering')) as Extract<PlayerView, { phase: 'answering' }>;
  assert.equal(v.question.question, 'Première ?');
  assert.equal(v.progress.total, 2);
});

test('podium writes history', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } });
  await viewIn(host, 'reveal');
  host.emit('host:next', { expected: 'reveal' });
  await viewIn(host, 'leaderboard');
  host.emit('host:next', { expected: 'leaderboard' });
  await viewIn(player, 'answering');
  await call(player, 'player:answer', { questionIndex: 1, answer: { choices: [1] } });
  await viewIn(host, 'reveal');
  host.emit('host:next', { expected: 'reveal' });
  await viewIn(player, 'podium');
  const history = await until(async () => {
    const list = (await (await fetch(`${b.srv.url}/api/history`)).json()) as { quizTitle: string; players: { name: string; score: number }[] }[];
    return list.length > 0 ? list : null;
  });
  const [entry] = history;
  assert.equal(entry?.quizTitle, 'Réseau');
  assert.equal(entry?.players[0]?.name, 'Alice');
  assert.ok((entry?.players[0]?.score ?? 0) > 0);
  // the whole game is kept too: every question with what each player answered
  const results = (await (await fetch(`${b.srv.url}/api/history/${(entry as unknown as { id: string }).id}/results`)).json()) as { questions: unknown[]; answers: { name: string; cell: string }[][] };
  assert.equal(results.questions.length, 2);
  assert.deepEqual(results.answers.map((list) => list.map((a) => a.name)), [['Alice'], ['Alice']]);
});

test('kicked socket can no longer act in the room', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, created } = await hostWithPlayer(b);
  const troll = await b.client();
  const j = await call(troll, 'player:join', { code: created.code, name: 'Troll', avatar: '🐸', color: '#00ff00' });
  host.emit('host:kick', { playerId: j.playerId });
  await until(() => troll.closedWith);
  assert.deepEqual(await call(troll, 'player:team:create', { name: 'Spam' }), { ok: false, error: 'role' });
  const v = await until(() => host.views.findLast((x) => 'players' in x && x.players.length === 1));
  assert.deepEqual((v as HostView).teams, []);
});

test('remote mute reaches the screen and ignores non-boolean values', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, created } = await hostWithPlayer(b);
  const remote = await b.client();
  await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  remote.emit('host:settings', { muted: 'yes' });
  remote.emit('host:settings', { muted: true });
  await until(() => host.views.findLast((v) => 'muted' in v && v.muted === true));
  assert.equal(host.views.some((v) => 'muted' in v && (v as { muted: unknown }).muted === 'yes'), false);
});

test('the remote turns the music off and skips a track; bad payloads are ignored', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, created } = await hostWithPlayer(b);
  const remote = await b.client();
  await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  const start = (host.views.findLast((v) => 'music' in v) as HostView).music.track!;
  remote.emit('host:music:skip', { from: 'x' });
  remote.emit('host:music:skip', { from: start });
  await until(() => host.views.findLast((v) => 'music' in v && v.music.track !== start));
  remote.emit('host:settings', { music: 'no' });
  remote.emit('host:settings', { music: false });
  await until(() => host.views.findLast((v) => 'music' in v && v.music.on === false));
});

test('screen re-attach gets the remote link again', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { created } = await hostWithPlayer(b);
  const screen = await b.client();
  const r = await call(screen, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'screen' });
  assert.equal(r.remoteUrl, created.remoteUrl);
});

test('the remote switches the leaderboard screen off for the room', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, created } = await hostWithPlayer(b);
  const remote = await b.client();
  await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  remote.emit('host:settings', { leaderboard: 'no' });
  remote.emit('host:settings', { leaderboard: false });
  await until(() => host.views.findLast((v) => 'showLeaderboard' in v && v.showLeaderboard === false));
});

test('a burst of answers reaches the screen as a few views, the last one complete', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const others: Client[] = [];
  for (let i = 0; i < 19; i++) {
    const c = await b.client();
    await call(c, 'player:join', { code: created.code, name: `J${i}`, avatar: '🐶', color: '#00ff00' });
    others.push(c);
  }
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  const before = host.views.length;
  // 19 of 20 answer, so the question stays open
  await Promise.all(others.map((c) => call(c, 'player:answer', { questionIndex: 0, answer: { choices: [0] } })));
  const done = await until(() => host.views.findLast((v) => v.phase === 'answering' && 'answered' in v && v.answered === 19));
  assert.ok(done);
  const sent = host.views.slice(before).filter((v) => v.phase === 'answering').length;
  assert.ok(sent <= 6, `${sent} host views for 19 answers`);
});

test('the options chosen before launching apply to the new game', async (t) => {
  const b = await boot();
  t.after(b.close);
  const host = await b.client();
  const created = await call(host, 'host:create', { quizId: b.quizId, origin: 'http://localhost:3000', settings: { shuffleQuestions: true, leaderboard: false, mode: 'teams' } });
  assert.equal(created.ok, true);
  const v = (await until(() => host.views.findLast((x) => x.phase === 'lobby'))) as HostView & { phase: 'lobby' };
  assert.equal(v.shuffleQuestions, true);
  assert.equal(v.showLeaderboard, false);
  assert.equal(v.mode, 'teams');
});

test('the question order can still be changed in the lobby, not once the game runs', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host } = await hostWithPlayer(b);
  const last = () => host.views.at(-1) as HostView;
  host.emit('host:settings', { shuffleQuestions: true });
  assert.ok(await until(() => last().shuffleQuestions));
  host.emit('host:settings', { shuffleQuestions: false });
  assert.ok(await until(() => !last().shuffleQuestions));
  host.emit('host:next', { expected: 'lobby' });
  assert.ok(await until(() => last().phase !== 'lobby'));
  host.emit('host:settings', { shuffleQuestions: true, reactions: false });
  assert.ok(await until(() => !last().reactions));
  assert.equal(last().shuffleQuestions, false);
});

test('only the remote receives the votes live; the TV screen waits for the reveal', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const remote = await b.client();
  assert.equal((await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' })).ok, true);
  const bob = await b.client();
  await call(bob, 'player:join', { code: created.code, name: 'Bob', avatar: '🐶', color: '#00ff00' });
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } });
  const live = (await until(() => remote.views.findLast((v) => v.phase === 'answering' && 'live' in v && (v as { live: { counts: number[] } | null }).live?.counts.some((c) => c > 0)))) as unknown as { live: { counts: number[] } };
  assert.equal(live.live.counts.reduce((a, c) => a + c, 0), 1);
  assert.ok(host.views.every((v) => !('live' in v)), 'the screen never gets live votes');
});

test('a phone launches a quiz on a waiting TV and becomes its remote', async (t) => {
  const b = await boot();
  t.after(b.close);
  const tv = await b.client();
  let launched: { code: string; hostToken: string; joinUrl: string } | null = null;
  tv.on('screen:launched', (p: typeof launched) => (launched = p));
  const waiting = await call(tv, 'screen:wait', { origin: 'http://192.168.1.133:3000' });
  assert.equal(waiting.ok, true);
  assert.match(waiting.label, /^[A-Z0-9]{4}$/);

  const screens = (await (await fetch(`${b.srv.url}/api/screens`)).json()) as { label: string }[];
  assert.deepEqual(screens.map((s) => s.label), [waiting.label]);

  const res = await fetch(`${b.srv.url}/api/screens/${waiting.label}/launch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quizId: b.quizId, settings: { leaderboard: false } }),
  });
  assert.equal(res.status, 200);
  const { code, remotePath } = (await res.json()) as { code: string; remotePath: string };
  const got = await until(() => launched);
  assert.equal(got.code, code);
  assert.equal(got.joinUrl, `http://192.168.1.133:3000/?code=${code}`, 'the TV page address is the players address');
  const lobby = (await viewIn(tv, 'lobby')) as HostView;
  assert.equal(lobby.showLeaderboard, false);

  // the TV is busy now, and the phone drives it with the link it got
  assert.deepEqual(await (await fetch(`${b.srv.url}/api/screens`)).json(), []);
  const token = decodeURIComponent(/token=([^&]+)/.exec(remotePath)![1]!);
  const remote = await b.client();
  assert.equal((await call(remote, 'host:attach', { code, hostToken: token, role: 'remote' })).ok, true);
  assert.equal((await fetch(`${b.srv.url}/api/screens/ZZZZ/launch`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ quizId: b.quizId }) })).status, 404);
});

test('a waiting TV disappears from the list when it closes', async (t) => {
  const b = await boot();
  t.after(b.close);
  const tv = await b.client();
  await call(tv, 'screen:wait', { origin: 'http://localhost:3000' });
  tv.disconnect();
  await until(async () => ((await (await fetch(`${b.srv.url}/api/screens`)).json()) as unknown[]).length === 0);
});

test('a player reaction reaches the TV with their name; unknown emoji, floods and switched-off reactions are refused', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player } = await hostWithPlayer(b);
  const got: { emoji: string; name: string }[] = [];
  host.on('reaction', (r: { emoji: string; name: string }) => got.push(r));
  assert.deepEqual(await call(player, 'player:react', { emoji: '👍' }), { ok: true });
  await until(() => got.length === 1);
  assert.deepEqual([got[0]!.emoji, got[0]!.name], ['👍', 'Alice']);
  assert.equal((await call(player, 'player:react', { emoji: '💩<script>' })).ok, false);
  assert.equal((await call(player, 'player:react', null)).ok, false);
  const burst = await Promise.all(Array.from({ length: 10 }, () => call(player, 'player:react', { emoji: '🔥' })));
  assert.ok(burst.some((r) => r.ok === false && r.error === 'rate'), 'a burst is cut short');
  assert.equal((await call(host, 'player:react', { emoji: '👍' })).ok, false, 'only players react');
  host.emit('host:settings', { reactions: false });
  await until(() => host.views.findLast((v) => 'reactions' in v && v.reactions === false));
  await until(() => player.views.findLast((v) => 'reactions' in v && v.reactions === false));
  assert.deepEqual(await call(player, 'player:react', { emoji: '👍' }), { ok: false, error: 'off' });
});

test('a player redraws their avatar in the lobby; junk, floods and non-players are refused; the animator can reset it', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const drawing = '~BFFPP';
  assert.deepEqual(await call(player, 'player:profile', { avatar: drawing, color: '#3f6fb5' }), { ok: true });
  const seen = await until(() => host.views.findLast((v) => v.phase === 'lobby' && 'players' in v && v.players[0]?.avatar === drawing));
  assert.equal((seen as HostView).players[0]?.color, '#3f6fb5');
  assert.deepEqual(await call(player, 'player:profile', { avatar: 'nope' }), { ok: false, error: 'shape' });
  assert.deepEqual(await call(player, 'player:profile', null), { ok: false, error: 'shape' });
  assert.equal((await call(host, 'player:profile', { avatar: '🦊' })).ok, false, 'only players');
  const burst = await Promise.all(Array.from({ length: 30 }, () => call(player, 'player:profile', { color: '#0f7a80' })));
  assert.ok(burst.some((r) => r.error === 'rate'), 'a burst is cut short');

  const id = (seen as HostView).players[0]!.id;
  assert.deepEqual(await call(host, 'host:avatar:reset', { playerId: id }), { ok: true });
  await until(() => host.views.findLast((v) => v.phase === 'lobby' && 'players' in v && v.players[0]?.avatar !== drawing));
  const locked = await until(() => player.views.findLast((v) => v.phase === 'lobby' && 'avatarLocked' in v && v.avatarLocked));
  assert.ok(locked);
  assert.equal((await call(player, 'host:avatar:reset', { playerId: id })).ok, false, 'a player cannot reset');
  assert.equal((await call(host, 'host:avatar:reset', { playerId: 'nope' })).ok, false);
  void created;
});

test('a player who leaves the lobby frees their seat and can no longer act', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created, joined } = await hostWithPlayer(b);
  assert.equal((await call(player, 'player:leave')).ok, true);
  await until(() => host.views.findLast((v) => 'players' in v && v.players.length === 0));
  assert.deepEqual(await call(player, 'player:team:create', { name: 'X' }), { ok: false, error: 'role' });
  const again = await b.client();
  assert.equal((await call(again, 'player:attach', { code: created.code, playerId: joined.playerId, token: joined.token })).ok, false);
});

test('a player who leaves during the game keeps their score on the board, shown as gone', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  assert.equal((await call(player, 'player:leave')).ok, true);
  const v = await until(() => host.views.findLast((x) => 'players' in x && x.players[0]?.connected === false));
  assert.equal((v as HostView).players.length, 1);
});

test('leaving without being a player is refused', async (t) => {
  const b = await boot();
  t.after(b.close);
  const stranger = await b.client();
  assert.deepEqual(await call(stranger, 'player:leave'), { ok: false, error: 'role' });
});

test('a player who left mid-game gets their seat back by joining with the same name', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created, joined } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  assert.deepEqual(await call(player, 'player:leave', {}), { ok: true });
  await until(() => host.views.findLast((v) => 'players' in v && v.players.some((p) => !p.connected)));
  const phone = await b.client();
  const again = await call(phone, 'player:join', { code: created.code, name: 'alice', avatar: '🐶', color: '#00ff00' });
  assert.equal(again.ok, true, JSON.stringify(again));
  assert.equal(again.playerId, joined.playerId);
  const v = (await viewIn(phone, 'answering')) as PlayerView;
  assert.equal(v.me.name, 'Alice');
  assert.equal((await call(player, 'player:attach', { code: created.code, playerId: joined.playerId, token: joined.token })).ok, false);
});

test('a player asks to join mid-game, the remote lets them in at the next screen or turns them away', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  const remote = await b.client();
  assert.equal((await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' })).ok, true);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');

  const late = await b.client();
  const asked = await call(late, 'player:join', { code: created.code, name: 'Zoé', avatar: '🐶', color: '#00ff00' });
  assert.equal(asked.ok, true, JSON.stringify(asked));
  assert.equal(asked.pending, true);
  const seen = await until(() => remote.views.findLast((v) => 'admission' in v && (v as any).admission.requests.length === 1));
  assert.equal((seen as any).admission.requests[0].name, 'Zoé');
  assert.deepEqual(await call(late, 'player:attach', { code: created.code, playerId: asked.playerId, token: asked.token }), { ok: true, pending: true });
  assert.deepEqual(await call(remote, 'host:admit', { requestId: asked.playerId, accept: true }), { ok: true });
  assert.deepEqual(await call(remote, 'host:admit', { requestId: asked.playerId, accept: true }), { ok: false, error: 'unknown' });
  assert.equal(late.views.length, 0);
  await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } });
  await viewIn(host, 'reveal');
  host.emit('host:next', { expected: 'reveal' });
  const v = (await viewIn(late, 'leaderboard')) as PlayerView;
  assert.equal(v.me.name, 'Zoé');

  const troll = await b.client();
  const no = await call(troll, 'player:join', { code: created.code, name: 'Troll', avatar: '🐸', color: '#00ff00' });
  assert.equal(no.pending, true);
  assert.deepEqual(await call(host, 'host:admit', { requestId: no.playerId, accept: false }), { ok: true });
  await until(() => troll.closedWith === 'refused');
});

test('the TV shows the requests only while no remote is connected', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  const late = await b.client();
  const asked = await call(late, 'player:join', { code: created.code, name: 'Zoé', avatar: '🐶', color: '#00ff00', device: 'd-1' });
  assert.equal(asked.pending, true);
  await until(() => host.views.findLast((v) => 'requests' in v && v.requests.length === 1));
  const remote = await b.client();
  await call(remote, 'host:attach', { code: created.code, hostToken: created.hostToken, role: 'remote' });
  await until(() => (lastView(host) as HostView).requests.length === 0);
  remote.disconnect();
  await until(() => (lastView(host) as HostView).requests.length === 1);
  assert.deepEqual(await call(host, 'host:admit', { requestId: asked.playerId, accept: false }), { ok: true });
  await until(() => late.closedWith === 'refused');
  const again = await b.client();
  assert.deepEqual(await call(again, 'player:join', { code: created.code, name: 'Zoé bis', avatar: '🐶', color: '#00ff00', device: 'd-1' }), { ok: false, error: 'refused' });
});

test('a request still waiting when the podium comes is closed', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  await call(player, 'player:answer', { questionIndex: 0, answer: { choices: [0] } });
  await viewIn(host, 'reveal');
  host.emit('host:next', { expected: 'reveal' });
  await viewIn(host, 'leaderboard');
  host.emit('host:next', { expected: 'leaderboard' });
  await until(() => player.views.findLast((v) => v.phase === 'answering' && v.progress.index === 1));
  const late = await b.client();
  assert.equal((await call(late, 'player:join', { code: created.code, name: 'Zoé', avatar: '🐶', color: '#00ff00' })).pending, true);
  await call(player, 'player:answer', { questionIndex: 1, answer: { choices: [0] } });
  await until(() => host.views.findLast((v) => v.phase === 'reveal' && v.progress.index === 1));
  host.emit('host:next', { expected: 'reveal' });
  await viewIn(host, 'podium');
  await until(() => late.closedWith === 'late');
});

test('requests to join a running game: 3 a minute per phone, many for one wifi, none counted to take a seat back', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created, joined } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  const ask = async (name: string, device: string) => call(await b.client(), 'player:join', { code: created.code, name, avatar: '🐶', color: '#00ff00', device });
  // one phone cancelling and asking again and again
  const same = [];
  for (let i = 0; i < 4; i++) same.push((await ask(`S${i}`, 'troll')).ok);
  assert.deepEqual(same, [true, true, true, false]);
  // a group arriving together on the same wifi
  for (let i = 0; i < 12; i++) assert.equal((await ask(`G${i}`, `guest-${i}`)).ok, true);
  // coming back to one's own seat is never limited
  // the latest TV view, not an older one: Alice must be gone right now before she comes back
  const gone = () => until(() => (lastView(host) as HostView).players.some((p) => p.id === joined.playerId && !p.connected));
  await call(player, 'player:leave', {});
  for (let i = 0; i < 4; i++) {
    await gone();
    const phone = await b.client();
    const back = await call(phone, 'player:join', { code: created.code, name: 'Alice', avatar: '🐶', color: '#00ff00', device: 'troll' });
    assert.equal(back.playerId, joined.playerId);
    phone.disconnect();
  }
});

test('the remote accepts every request in one go', async (t) => {
  const b = await boot();
  t.after(b.close);
  const { host, player, created } = await hostWithPlayer(b);
  host.emit('host:next', { expected: 'lobby' });
  await viewIn(player, 'answering');
  for (const name of ['A', 'B']) {
    const c = await b.client();
    assert.equal((await call(c, 'player:join', { code: created.code, name, avatar: '🐶', color: '#00ff00' })).pending, true);
  }
  assert.deepEqual(await call(host, 'host:admit:all', {}), { ok: true, count: 2 });
  await until(() => (lastView(host) as HostView).requests.length === 0);
});
