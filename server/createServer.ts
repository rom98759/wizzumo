import http from 'node:http';
import type os from 'node:os';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import type { Config } from './config.ts';
import { realClock, type Clock } from './engine/clock.ts';
import { createApp } from './http/app.ts';
import { createAuth } from './http/auth.ts';
import { createRoomRegistry } from './net/rooms.ts';
import { attachSockets, type IO, type Screens } from './net/sockets.ts';
import { createHistoryStore } from './store/historyStore.ts';
import { createQuizStore } from './store/quizStore.ts';

const DEFAULT_GRACE_MS = 25_000;
const DEFAULT_IDLE_MS = 6 * 3600 * 1000;
// every client message is tiny; a large frame can only be abuse
const MAX_SOCKET_MESSAGE_BYTES = 16 * 1024;

export type ServerOverrides = {
  graceMs?: number;
  idleMs?: number;
  clock?: Clock;
  random?: () => number;
  interfaces?: () => NodeJS.Dict<os.NetworkInterfaceInfo[]>;
};

export async function createServer(cfg: Config, o: ServerOverrides = {}) {
  const clock = o.clock ?? realClock;
  const graceMs = o.graceMs ?? DEFAULT_GRACE_MS;
  const quizzes = createQuizStore(cfg.dataDir);
  const history = createHistoryStore(cfg.dataDir);
  const auth = createAuth(cfg);
  const registry = createRoomRegistry({ clock, random: o.random, graceMs });
  // the sockets own the waiting TVs; the HTTP API (phone's launch button) reaches them through this
  const screens: Screens = { list: () => [], launch: async () => ({ ok: false, error: 'screen' }) };
  const lifecycle = { endRoom: (_code: string): boolean => false };
  const app = createApp({ cfg, quizzes, history, auth, rooms: registry.list, endRoom: (code) => lifecycle.endRoom(code), screens: { list: () => screens.list(), launch: (l, p) => screens.launch(l, p) } });

  const server = http.createServer(app);
  const io: IO = new Server(server, { serveClient: false, maxHttpBufferSize: MAX_SOCKET_MESSAGE_BYTES });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(cfg.port, () => resolve());
  });
  const port = (server.address() as AddressInfo).port;

  const sockets = attachSockets(io, {
    cfg,
    port,
    quizzes,
    history,
    auth,
    registry,
    clock,
    graceMs,
    idleMs: o.idleMs ?? DEFAULT_IDLE_MS,
    interfaces: o.interfaces,
  });
  Object.assign(screens, sockets.screens);
  lifecycle.endRoom = sockets.endRoom;

  return {
    url: `http://localhost:${port}`,
    port,
    close: () =>
      new Promise<void>((resolve) => {
        sockets.closeAll();
        io.close(() => resolve());
      }),
  };
}
