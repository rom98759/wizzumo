import { io, type Socket } from 'socket.io-client';
import type { Ack, AckResult, ClientToServer, ServerToClient } from '../../../shared/protocol.ts';

export type KClient = Socket<ServerToClient, ClientToServer>;

type AckEvent = {
  [K in keyof ClientToServer]: Parameters<ClientToServer[K]> extends [unknown, Ack<infer _R>] ? K : never;
}[keyof ClientToServer];
type PayloadOf<E extends AckEvent> = Parameters<ClientToServer[E]>[0];
type DataOf<E extends AckEvent> = Parameters<ClientToServer[E]>[1] extends Ack<infer R> ? R : never;

const ACK_TIMEOUT_MS = 5000;

export function connect(): KClient {
  const socket: KClient = io({ autoConnect: true });
  socket.on('ping', (ack) => ack(true));
  return socket;
}

/** Emits an event that expects an ack; a lost ack resolves as a 'timeout' error instead of hanging. */
export function emitAck<E extends AckEvent>(socket: KClient, event: E, payload: PayloadOf<E>): Promise<AckResult<DataOf<E>>> {
  type Raw = { timeout(ms: number): { emit(e: string, p: unknown, cb: (err: Error | null, r: AckResult<DataOf<E>>) => void): void } };
  return new Promise((resolve) => {
    (socket as unknown as Raw).timeout(ACK_TIMEOUT_MS).emit(event, payload, (err, r) => {
      resolve(err ? { ok: false, error: 'timeout' } : r);
    });
  });
}
