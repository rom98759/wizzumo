import type { MyLine } from '../../shared/protocol.ts';

export type LineInput = {
  players: { id: string; name: string; connected: boolean; answered: boolean; accuracy: number; elapsedMs: number | null }[];
};

/**
 * One line for a player's result screen comparing them with the room. It names at most one
 * other player (the right answerer just behind), never what anyone answered.
 */
export function playerLine(meId: string, { players }: LineInput): MyLine | null {
  const me = players.find((p) => p.id === meId);
  if (!me) return null;
  // someone who left without answering is not part of the comparison
  const others = players.filter((p) => p.id !== meId && (p.connected || p.answered));
  if (!me.answered) return others.length > 0 ? { kind: 'late' } : null;
  if (others.length === 0) return null;
  const right = others.filter((p) => p.accuracy > 0);
  if (me.accuracy > 0) {
    if (right.length === 0) return { kind: 'alone' };
    const mine = me.elapsedMs ?? 0;
    const behind = right.filter((p) => (p.elapsedMs ?? 0) > mine).sort((a, b) => (a.elapsedMs ?? 0) - (b.elapsedMs ?? 0));
    if (behind.length === right.length) return { kind: 'fastest' };
    if (behind[0]) return { kind: 'beat', name: behind[0].name, seconds: Math.round(((behind[0].elapsedMs ?? 0) - mine) / 1000) };
    return right.length === others.length ? { kind: 'everyone' } : null;
  }
  if (right.length === 0) return { kind: 'nobody' };
  const wrongOthers = others.length - right.length;
  return wrongOthers === 0 ? { kind: 'onlyMe' } : { kind: 'crowd', wrong: wrongOthers, others: others.length };
}
