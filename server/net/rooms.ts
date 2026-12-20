import { randomBytes } from 'node:crypto';
import type { Quiz } from '../../shared/quiz.ts';
import type { Clock } from '../engine/clock.ts';
import { Game, type ChangeScope } from '../engine/game.ts';

export type Room = {
  code: string;
  hostToken: string;
  game: Game;
  quizId: string;
  quizTitle: string;
  /** socket ids attached as screen or remote */
  controllers: Set<string>;
  /** the controllers that are remotes: while there is one, the TV leaves join requests to it */
  remotes: Set<string>;
  /** playerId -> the one socket currently speaking for that player */
  playerSockets: Map<string, string>;
  join: { base: string; certain: boolean } | null;
  /** what the server found by itself, to go back to after a manual correction */
  detectedJoin: { base: string; certain: boolean } | null;
  hostGraceTimer: unknown;
  idleTimer: unknown;
  historySaved: boolean;
};

export type RoomSummary = { code: string; quizTitle: string; phase: Game['phase']; players: number; hostToken: string };

const CODE_MIN = 100_000;
const CODE_SPAN = 900_000;
const RANDOM_TRIES = 50;

export function createRoomRegistry(deps: { clock: Clock; random?: () => number; graceMs?: number }) {
  const random = deps.random ?? Math.random;
  const rooms = new Map<string, Room>();

  function newCode(): string {
    for (let i = 0; i < RANDOM_TRIES; i++) {
      const code = String(CODE_MIN + Math.floor(random() * CODE_SPAN));
      if (!rooms.has(code)) return code;
    }
    // a degenerate random source must not hang the server
    for (let n = CODE_MIN; n < CODE_MIN + CODE_SPAN; n++) if (!rooms.has(String(n))) return String(n);
    throw new Error('no room code left');
  }

  function create(quiz: Quiz, onChange: (code: string, scope: ChangeScope) => void): Room {
    const code = newCode();
    const room: Room = {
      code,
      hostToken: randomBytes(24).toString('base64url'),
      // a snapshot: editing or deleting the quiz must not affect a running game
      game: new Game({
        code,
        quiz: structuredClone(quiz),
        clock: deps.clock,
        onChange: (scope) => onChange(code, scope),
        graceMs: deps.graceMs,
        random,
      }),
      quizId: quiz.id,
      quizTitle: quiz.title,
      controllers: new Set(),
      remotes: new Set(),
      playerSockets: new Map(),
      join: null,
      detectedJoin: null,
      hostGraceTimer: null,
      idleTimer: null,
      historySaved: false,
    };
    rooms.set(code, room);
    return room;
  }

  function destroy(code: string): void {
    const room = rooms.get(code);
    if (!room) return;
    if (room.hostGraceTimer !== null) deps.clock.clearTimeout(room.hostGraceTimer);
    if (room.idleTimer !== null) deps.clock.clearTimeout(room.idleTimer);
    room.game.dispose();
    rooms.delete(code);
  }

  return {
    create,
    get: (code: string) => rooms.get(code),
    destroy,
    codes: () => [...rooms.keys()],
    list: (): RoomSummary[] =>
      [...rooms.values()].map((r) => ({
        code: r.code,
        quizTitle: r.quizTitle,
        phase: r.game.phase,
        players: r.game.playerIds().length,
        hostToken: r.hostToken,
      })),
  };
}

export type RoomRegistry = ReturnType<typeof createRoomRegistry>;
