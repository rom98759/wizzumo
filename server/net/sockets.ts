import os from 'node:os';
import { clientIp } from '../http/clientIp.ts';
import { createHash, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
import type { Server, Socket } from 'socket.io';
import type { ClientToServer, CloseReason, GameMode, JoinInfo, Phase, ServerToClient } from '../../shared/protocol.ts';
import type { Answer } from '../../shared/quiz.ts';
import type { Config } from '../config.ts';
import type { Clock } from '../engine/clock.ts';
import type { ChangeScope } from '../engine/game.ts';
import { TEAM_PRESETS } from '../engine/teams.ts';
import type { Auth } from '../http/auth.ts';
import { parseJoinBase, resolveJoinBase } from '../http/joinUrl.ts';
import { createRateLimiter } from '../http/rateLimit.ts';
import { isReaction } from '../../shared/reactions.ts';
import { avatarText } from '../../shared/dressed.ts';
import type { HistoryStore } from '../store/historyStore.ts';
import type { QuizStore } from '../store/quizStore.ts';
import type { Room, RoomRegistry } from './rooms.ts';

type SocketData = { role: 'none' | 'controller' | 'player'; code: string | null; playerId: string | null; rtt: number };
export type IO = Server<ClientToServer, ServerToClient, Record<never, never>, SocketData>;
type KSocket = Socket<ClientToServer, ServerToClient, Record<never, never>, SocketData>;

export type SocketDeps = {
  cfg: Config;
  port: number;
  quizzes: QuizStore;
  history: HistoryStore;
  auth: Auth;
  registry: RoomRegistry;
  clock: Clock;
  graceMs: number;
  idleMs: number;
  interfaces?: () => NodeJS.Dict<os.NetworkInterfaceInfo[]>;
};

const PING_EVERY_MS = 5_000;
const PING_TIMEOUT_MS = 2_000;
const RTT_KEEP = 0.7;
const JOIN_FAILURES_PER_MIN = 6;
const PHASES: readonly Phase[] = ['lobby', 'reading', 'answering', 'reveal', 'leaderboard', 'content', 'podium'];

type Result = { ok: true; [k: string]: unknown } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const OK: Result = { ok: true };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const ctlRoom = (code: string) => `ctl:${code}`;
// Remotes also sit here: they get the live votes, which the TV screen must not show before the reveal.
const REACTIONS_PER_BURST = 3;
const REACTION_WINDOW_MS = 1500;
const PROFILE_PER_BURST = 12;
const PROFILE_WINDOW_MS = 3000;
const remoteRoom = (code: string) => `remote:${code}`;
const playerRoom = (code: string, id: string) => `p:${code}:${id}`;

function sameToken(a: string, b: string): boolean {
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

const HOST_UPDATE_MS = 250;
// Limits count per phone first (its `device` id): a whole room often shares one wifi, so one public ip.
// The ip limits only stop scripts, which can make up a new phone id each time.
const REQUESTS_PER_PHONE = 3;
const REQUESTS_PER_IP = 30;
const WRONG_CODES_PER_IP = 20;
// short names a waiting TV shows, without look-alike characters (0/O, 1/I)
const SCREEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type ScreenSummary = { label: string };
export type ScreenLaunch = { ok: true; code: string; remotePath: string } | { ok: false; error: 'screen' | 'quiz' };

export type Screens = { list(): ScreenSummary[]; launch(label: string, p: Record<string, unknown>): Promise<ScreenLaunch> };

export function attachSockets(io: IO, deps: SocketDeps): { closeAll(): void; endRoom(code: string): boolean; screens: Screens } {
  const { registry, clock } = deps;
  const joinFailures = createRateLimiter(WRONG_CODES_PER_IP, 60_000, clock);
  // a reaction is a little burst on the TV: a few per player per moment, the rest is noise
  const reactionLimit = createRateLimiter(REACTIONS_PER_BURST, REACTION_WINDOW_MS, clock);
  const profileLimit = createRateLimiter(PROFILE_PER_BURST, PROFILE_WINDOW_MS, clock);
  const phoneFailures = createRateLimiter(JOIN_FAILURES_PER_MIN, 60_000, clock);
  // asking to join a running game: enough for a group arriving together, not for a loop
  const requestsPerPhone = createRateLimiter(REQUESTS_PER_PHONE, 60_000, clock);
  const requestsPerIp = createRateLimiter(REQUESTS_PER_IP, 60_000, clock);
  const pending = new Map<string, { all: boolean; hosts: boolean; players: Set<string> }>();

  // ---- broadcasting: changes are coalesced per room and flushed once per tick ----

  function onChange(code: string, scope: ChangeScope): void {
    let p = pending.get(code);
    if (!p) {
      p = { all: false, hosts: false, players: new Set() };
      pending.set(code, p);
      queueMicrotask(() => flush(code));
    }
    if (scope === 'all') p.all = true;
    else if (scope === 'hosts') p.hosts = true;
    else for (const id of scope.players) p.players.add(id);
  }

  // Each answer changes only the screen's "12 / 30 answered": those updates are sent at most every
  // HOST_UPDATE_MS, so 300 answers cost a handful of full host views, not 300. Phase changes go at once.
  const hostTimers = new Map<string, unknown>();
  const lastHostEmit = new Map<string, number>();
  function emitHost(code: string): void {
    const room = registry.get(code);
    if (!room) return;
    lastHostEmit.set(code, clock.now());
    io.to(ctlRoom(code)).except(remoteRoom(code)).emit('view', room.game.hostView());
    io.to(remoteRoom(code)).emit('view', room.game.remoteView());
  }
  function hostUpdate(code: string, urgent: boolean): void {
    const timer = hostTimers.get(code);
    const wait = HOST_UPDATE_MS - (clock.now() - (lastHostEmit.get(code) ?? -Infinity));
    if (urgent || wait <= 0) {
      if (timer !== undefined) clock.clearTimeout(timer);
      hostTimers.delete(code);
      return emitHost(code);
    }
    if (timer !== undefined) return;
    hostTimers.set(
      code,
      clock.setTimeout(() => {
        hostTimers.delete(code);
        emitHost(code);
      }, wait),
    );
  }

  function flush(code: string): void {
    const p = pending.get(code);
    pending.delete(code);
    const room = registry.get(code);
    if (!p || !room) return;
    const { game } = room;
    if (p.all || p.hosts) hostUpdate(code, p.all);
    for (const id of p.all ? game.playerIds() : p.players) {
      const v = game.playerView(id);
      if (v) io.to(playerRoom(code, id)).emit('view', v);
    }
    if (game.phase === 'podium') {
      // too late to come in: the phones still waiting are told so
      for (const id of game.requestIds()) {
        const seat = playerRoom(code, id);
        io.to(seat).emit('closed', { reason: 'late' });
        io.in(seat).socketsLeave(seat);
        room.playerSockets.delete(id);
        game.kick(id);
      }
      if (!room.historySaved) saveHistory(room);
    }
  }

  function saveHistory(room: Room): void {
    room.historySaved = true;
    const v = room.game.hostView();
    const teamName = new Map(v.teams.map((t) => [t.id, t.name]));
    try {
      deps.history.add({
        quizId: room.quizId,
        quizTitle: v.quizTitle,
        mode: v.mode,
        players: v.players.map((p) => ({ name: p.name, avatar: avatarText(p.avatar), score: p.score, rank: p.rank, team: p.teamId ? (teamName.get(p.teamId) ?? null) : null })),
        teams: v.teams.map((t) => ({ name: t.name, score: t.score, rank: t.rank })),
      }, room.game.archive());
    } catch (err) {
      console.error('history write failed', err);
    }
  }

  // ---- room lifecycle ----

  function close(code: string, reason: CloseReason): void {
    const room = registry.get(code);
    if (!room) return;
    const rooms = [ctlRoom(code), ...[...room.game.playerIds(), ...room.game.requestIds()].map((id) => playerRoom(code, id))];
    io.to(rooms).emit('closed', { reason });
    io.in(rooms).socketsLeave(rooms);
    registry.destroy(code);
  }

  function touch(room: Room): void {
    if (room.idleTimer !== null) clock.clearTimeout(room.idleTimer);
    room.idleTimer = clock.setTimeout(() => close(room.code, 'expired'), deps.idleMs);
  }

  async function joinInfo(room: Room): Promise<JoinInfo> {
    const join = (room.join ??= resolveJoinBase({
      publicUrl: deps.cfg.publicUrl,
      hostOrigin: null,
      port: deps.port,
      inDocker: deps.cfg.inDocker,
      interfaces: (deps.interfaces ?? os.networkInterfaces)(),
    }));
    const joinUrl = `${join.base}/?code=${room.code}`;
    const remoteUrl = `${join.base}/host/remote#code=${room.code}&token=${room.hostToken}`;
    const { modules } = QRCode.create(joinUrl, { errorCorrectionLevel: 'M' });
    const qr = { size: modules.size, bits: Array.from(modules.data, (b) => (b ? '1' : '0')).join('') };
    return { joinUrl, joinUrlCertain: join.certain, qr, remoteUrl };
  }

  // ---- per-socket attachment ----

  function release(socket: KSocket): void {
    const { role, code, playerId } = socket.data;
    socket.data.role = 'none';
    socket.data.code = null;
    socket.data.playerId = null;
    const room = code ? registry.get(code) : undefined;
    if (!room || !code) return;
    if (role === 'controller') {
      socket.leave(ctlRoom(code));
      socket.leave(remoteRoom(code));
      room.controllers.delete(socket.id);
      if (room.remotes.delete(socket.id)) room.game.setRemoteConnected(room.remotes.size > 0);
      if (room.controllers.size === 0) {
        room.hostGraceTimer = clock.setTimeout(() => close(code, 'hostLeft'), deps.graceMs);
      }
    } else if (role === 'player' && playerId) {
      socket.leave(playerRoom(code, playerId));
      if (room.playerSockets.get(playerId) === socket.id) {
        room.playerSockets.delete(playerId);
        room.game.disconnectPlayer(playerId);
      }
    }
  }

  /** Forgets the socket's role without the side effects of a disconnect (no grace, no offline mark). */
  function detach(socket: KSocket): void {
    const { code, playerId } = socket.data;
    if (code && playerId) socket.leave(playerRoom(code, playerId));
    if (code) {
      socket.leave(ctlRoom(code));
      socket.leave(remoteRoom(code));
    }
    socket.data.role = 'none';
    socket.data.code = null;
    socket.data.playerId = null;
  }

  function attachController(socket: KSocket, room: Room, role: 'screen' | 'remote' = 'screen'): void {
    release(socket);
    socket.data.role = 'controller';
    socket.data.code = room.code;
    room.controllers.add(socket.id);
    if (room.hostGraceTimer !== null) clock.clearTimeout(room.hostGraceTimer);
    room.hostGraceTimer = null;
    socket.join(ctlRoom(room.code));
    if (role === 'remote') {
      socket.join(remoteRoom(room.code));
      room.remotes.add(socket.id);
      room.game.setRemoteConnected(true);
    }
    socket.emit('view', role === 'remote' ? room.game.remoteView() : room.game.hostView());
  }

  function attachPlayer(socket: KSocket, room: Room, playerId: string): void {
    release(socket);
    const previous = room.playerSockets.get(playerId);
    if (previous && previous !== socket.id) {
      // the newest tab wins; the old one stops receiving views and no longer counts as connected
      const old = io.sockets.sockets.get(previous);
      if (old) detach(old);
    }
    socket.data.role = 'player';
    socket.data.code = room.code;
    socket.data.playerId = playerId;
    room.playerSockets.set(playerId, socket.id);
    socket.join(playerRoom(room.code, playerId));
  }

  const controlled = (socket: KSocket) =>
    socket.data.role === 'controller' && socket.data.code ? registry.get(socket.data.code) : undefined;
  const playing = (socket: KSocket) => {
    const { role, code, playerId } = socket.data;
    const room = role === 'player' && code ? registry.get(code) : undefined;
    return room && playerId ? { room, playerId } : undefined;
  };

  /** Unknown codes are counted per IP to make guessing a running game's code slow. */
  const ipOf = (socket: KSocket) => clientIp(socket.handshake.address, socket.handshake.headers['x-forwarded-for'], deps.cfg.trustProxy);
  const unknownCode = (socket: KSocket, device: string) => {
    const byIp = joinFailures.hit(ipOf(socket));
    const byPhone = !device || phoneFailures.hit(device);
    return byIp && byPhone ? fail('code') : fail('rate');
  };

  // ---- events ----

  /** Game options, from the launch dialog (host:create) or the remote (host:settings); anything else is ignored. */
  function applySettings(room: Room, raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const p = raw as Record<string, unknown>;
    if (p.mode === 'solo' || p.mode === 'teams') room.game.setMode(p.mode as GameMode);
    if (typeof p.shuffleQuestions === 'boolean') room.game.setShuffleQuestions(p.shuffleQuestions);
    if (typeof p.muted === 'boolean') room.game.setMuted(p.muted);
    if (typeof p.music === 'boolean') room.game.setMusic(p.music);
    if (typeof p.reactions === 'boolean') room.game.setReactions(p.reactions);
    if (typeof p.leaderboard === 'boolean') room.game.setShowLeaderboard(p.leaderboard);
    if (typeof p.autoAdvance === 'number') room.game.setAutoAdvance(p.autoAdvance);
    if (typeof p.authors === 'boolean') room.game.setShowAuthors(p.authors);
    if (typeof p.autoAdmit === 'boolean') room.game.setAutoAdmit(p.autoAdmit);
    if (p.lateScore === 'zero' || p.lateScore === 'last') room.game.setLateScore(p.lateScore);
  }

  // ---- TV screens waiting for a game ----
  const waiting = new Map<string, { socket: KSocket; origin: string | null; since: number }>();
  function forgetScreen(socketId: string): void {
    for (const [label, w] of waiting) if (w.socket.id === socketId) waiting.delete(label);
  }

  /** A new game driven by `socket` as its screen; null when the quiz does not exist. */
  function startRoom(socket: KSocket, quizId: string, origin: string | null, joinBase: string, settings: unknown): Room | null {
    const quiz = deps.quizzes.get(quizId);
    if (!quiz) return null;
    forgetScreen(socket.id);
    const room = registry.create(quiz, onChange);
    room.detectedJoin = resolveJoinBase({
      publicUrl: deps.cfg.publicUrl,
      hostOrigin: origin,
      port: deps.port,
      inDocker: deps.cfg.inDocker,
      interfaces: (deps.interfaces ?? os.networkInterfaces)(),
    });
    // the address this TV corrected in an earlier game wins over detection
    const saved = parseJoinBase(joinBase);
    room.join = saved ? { base: saved, certain: true } : room.detectedJoin;
    applySettings(room, settings);
    attachController(socket, room);
    touch(room);
    return room;
  }

  io.on('connection', (socket: KSocket) => {
    socket.data = { role: 'none', code: null, playerId: null, rtt: 0 };

    const ping = () => {
      const start = performance.now();
      socket
        .timeout(PING_TIMEOUT_MS)
        .emitWithAck('ping')
        .then(() => {
          const rtt = performance.now() - start;
          socket.data.rtt = socket.data.rtt === 0 ? rtt : RTT_KEEP * socket.data.rtt + (1 - RTT_KEEP) * rtt;
        })
        .catch(() => {});
    };
    ping();
    const pinger = setInterval(ping, PING_EVERY_MS);
    pinger.unref();

    /** Every handler gets a plain object payload and always answers its ack, even on bad input. */
    const on = (event: keyof ClientToServer, handler: (p: Record<string, unknown>) => Result | void | Promise<Result | void>) => {
      (socket as unknown as { on(e: string, l: (...a: unknown[]) => void): void }).on(event, async (...args: unknown[]) => {
        const last = args.at(-1);
        const ack = typeof last === 'function' ? (last as (r: Result) => void) : null;
        const payload = isObj(args[0]) ? args[0] : {};
        try {
          const room = socket.data.code ? registry.get(socket.data.code) : undefined;
          if (room) touch(room);
          const r = await handler(payload);
          ack?.(r ?? OK);
        } catch (err) {
          console.error(`socket handler ${event} failed`, err);
          ack?.(fail('internal'));
        }
      });
    };

    const control = (handler: (room: Room, p: Record<string, unknown>) => Result | void) => (p: Record<string, unknown>) => {
      const room = controlled(socket);
      return room ? handler(room, p) : fail('role');
    };

    on('host:create', async (p) => {
      if (!deps.auth.allowed(socket.handshake.headers.cookie)) return fail('auth');
      const room = startRoom(socket, str(p.quizId), str(p.origin) || null, str(p.joinBase), p.settings);
      if (!room) return fail('quiz');
      return { ok: true, code: room.code, hostToken: room.hostToken, ...(await joinInfo(room)) };
    });

    on('host:attach', async (p) => {
      const room = registry.get(str(p.code));
      if (!room || !sameToken(str(p.hostToken), room.hostToken)) return fail('session');
      attachController(socket, room, p.role === 'remote' ? 'remote' : 'screen');
      touch(room);
      return { ok: true, ...(await joinInfo(room)) };
    });

    on('host:setJoinBase', async (p) => {
      const room = controlled(socket);
      if (!room) return fail('role');
      // an empty address goes back to the detected one
      if (str(p.base).trim() === '') room.join = room.detectedJoin;
      else {
        const base = parseJoinBase(str(p.base));
        if (!base) return fail('url');
        room.join = { base, certain: true };
      }
      const info = await joinInfo(room);
      // the remotes show the code and address too
      io.to(remoteRoom(room.code)).emit('join', info);
      return { ok: true, ...info };
    });

    on(
      'host:settings',
      control((room, p) => {
        applySettings(room, p);
      }),
    );
    on('host:music:skip', control((room, p) => void (Number.isInteger(p.from) && room.game.skipTrack(p.from as number))));
    on('host:team:create', control((room, p) => void room.game.createTeam(str(p.name).trim() ? str(p.name) : null, str(p.color))));
    on('host:team:delete', control((room, p) => room.game.deleteTeam(str(p.teamId))));
    on(
      'host:team:shuffle',
      control((room, p) => room.game.shuffleTeams(typeof p.count === 'number' && Number.isInteger(p.count) ? p.count : undefined)),
    );
    on(
      'host:admit',
      control((room, p) => {
        const id = str(p.requestId);
        if (!room.game.admit(id, p.accept === true)) return fail('unknown');
        if (p.accept !== true) {
          const seat = playerRoom(room.code, id);
          io.to(seat).emit('closed', { reason: 'refused' });
          io.in(seat).socketsLeave(seat);
          room.playerSockets.delete(id);
        }
        return OK;
      }),
    );
    on('host:admit:all', control((room) => ({ ok: true, count: room.game.admitAll() })));
    on(
      'host:avatar:reset',
      control((room, p) => (room.game.resetAvatar(str(p.playerId)) ? OK : fail('unknown'))),
    );
    on(
      'host:kick',
      control((room, p) => {
        const id = str(p.playerId);
        if (!room.game.getPlayer(id)) return fail('unknown');
        const sid = room.playerSockets.get(id);
        const target = sid ? io.sockets.sockets.get(sid) : undefined;
        if (target) {
          target.emit('closed', { reason: 'kicked' });
          detach(target);
        }
        room.playerSockets.delete(id);
        room.game.kick(id);
      }),
    );
    on(
      'host:next',
      control((room, p) => {
        const expected = PHASES.includes(p.expected as Phase) ? (p.expected as Phase) : undefined;
        if (!expected) return fail('expected');
        room.game.next(expected);
      }),
    );
    on(
      'host:results',
      control((room, p) => {
        const show = p.show;
        if (show !== 'podium' && show !== 'grid' && typeof show !== 'number') return fail('show');
        room.game.showResults(show);
      }),
    );
    on('host:pause', control((room) => void room.game.pause()));
    on('host:resume', control((room) => void room.game.resume()));
    on('host:end', control((room) => close(room.code, 'hostLeft')));

    on('player:join', (p) => {
      const room = registry.get(str(p.code));
      const device = str(p.device).slice(0, 64);
      if (!room) return unknownCode(socket, device);
      if (room.game.phase !== 'lobby' && !room.game.takesSeatBack(str(p.name))) {
        const byIp = requestsPerIp.hit(`${room.code}:${ipOf(socket)}`);
        const byPhone = !device || requestsPerPhone.hit(`${room.code}:${device}`);
        if (!byIp || !byPhone) return fail('rate');
      }
      const r = room.game.addPlayer({ name: str(p.name), avatar: str(p.avatar), color: str(p.color), device });
      if (!r.ok) return fail(r.error);
      attachPlayer(socket, room, r.playerId);
      return { ok: true, playerId: r.playerId, token: r.token, ...(r.pending ? { pending: true as const } : {}) };
    });

    on('player:attach', (p) => {
      const room = registry.get(str(p.code));
      if (!room) return unknownCode(socket, '');
      const playerId = str(p.playerId);
      if (!room.game.reconnectPlayer(playerId, str(p.token))) return fail('session');
      attachPlayer(socket, room, playerId);
      if (room.game.isPending(playerId)) return { ok: true, pending: true as const };
      const v = room.game.playerView(playerId);
      if (v) socket.emit('view', v);
    });

    on('player:team:create', (p) => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      const used = new Set(ctx.room.game.teamList().map((t) => t.color));
      const color = (TEAM_PRESETS.find((t) => !used.has(t.color)) ?? TEAM_PRESETS[0]!).color;
      const r = ctx.room.game.createTeam(str(p.name), color, ctx.playerId);
      return r.ok ? { ok: true, teamId: r.teamId } : fail(r.error);
    });

    on('player:team:join', (p) => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      if (!ctx.room.game.joinTeam(ctx.playerId, str(p.teamId))) return fail('team');
    });

    on('player:profile', (p) => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      if (!profileLimit.hit(`${ctx.room.code}:${ctx.playerId}`)) return fail('rate');
      const r = ctx.room.game.setProfile(ctx.playerId, { avatar: p.avatar, color: p.color });
      return r.ok ? OK : fail(r.error);
    });

    on('player:leave', () => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      const { room, playerId } = ctx;
      const waiting = room.game.isPending(playerId);
      release(socket);
      if (room.game.phase === 'lobby' || waiting) room.game.kick(playerId);
      return OK;
    });

    on('player:react', (p) => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      if (!isReaction(p.emoji)) return fail('shape');
      if (!ctx.room.game.reactions) return fail('off');
      if (!reactionLimit.hit(`${ctx.room.code}:${ctx.playerId}`)) return fail('rate');
      const me = ctx.room.game.getPlayer(ctx.playerId);
      if (!me) return fail('role');
      io.to(ctlRoom(ctx.room.code)).emit('reaction', { emoji: p.emoji, name: me.name, avatar: me.avatar, color: me.color });
      return OK;
    });

    on('player:answer', (p) => {
      const ctx = playing(socket);
      if (!ctx) return fail('role');
      if (!isObj(p.answer) || typeof p.questionIndex !== 'number') return fail('shape');
      const r = ctx.room.game.submitAnswer(ctx.playerId, p.questionIndex, p.answer as Answer, socket.data.rtt);
      return r.ok ? OK : fail(r.error);
    });

    // A TV page with no game yet offers itself to the phones (launch from /admin on the phone).
    on('screen:wait', (p) => {
      if (!deps.auth.allowed(socket.handshake.headers.cookie)) return fail('auth');
      forgetScreen(socket.id);
      let label: string;
      do label = Array.from({ length: 4 }, () => SCREEN_ALPHABET[Math.floor(Math.random() * SCREEN_ALPHABET.length)]).join('');
      while (waiting.has(label));
      waiting.set(label, { socket, origin: str(p.origin) || null, since: clock.now() });
      return { ok: true, label };
    });

    socket.on('disconnect', () => {
      clearInterval(pinger);
      forgetScreen(socket.id);
      release(socket);
    });
  });

  return {
    closeAll() {
      for (const code of registry.codes()) close(code, 'hostLeft');
    },
    /** The admin ends a game from the list of running games: everyone is told, the room is gone. */
    endRoom(code: string): boolean {
      if (!registry.get(code)) return false;
      close(code, 'hostLeft');
      return true;
    },
    screens: {
      list: (): ScreenSummary[] => [...waiting].sort((a, b) => b[1].since - a[1].since).map(([label]) => ({ label })),
      async launch(label: string, p: Record<string, unknown>): Promise<ScreenLaunch> {
        const entry = waiting.get(label);
        if (!entry) return { ok: false, error: 'screen' };
        const room = startRoom(entry.socket, str(p.quizId), entry.origin, str(p.joinBase), p.settings);
        if (!room) return { ok: false, error: 'quiz' };
        entry.socket.emit('screen:launched', { code: room.code, hostToken: room.hostToken, ...(await joinInfo(room)) });
        return { ok: true, code: room.code, remotePath: `/host/remote#code=${room.code}&token=${encodeURIComponent(room.hostToken)}` };
      },
    },
  };
}
