import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { KClient } from '../net/client.ts';
import s from './host.module.css';

type Flying = { id: number; emoji: string; name: string; x: number; drift: number };

/** How long one reaction floats up, and how many can be in the air at once (a room of 300 stays readable). */
const FLIGHT_MS = 3200;
const MAX_IN_AIR = 24;

/** Players' reactions rising along the right edge of the TV, each with the sender's name. */
export function ReactionLayer({ socket }: { socket: KClient }) {
  const [items, setItems] = useState<Flying[]>([]);
  const next = useRef(0);
  useEffect(() => {
    const timers = new Set<number>();
    const add = (r: { emoji: string; name: string }) => {
      const id = next.current++;
      const item = { id, emoji: r.emoji, name: r.name, x: Math.random(), drift: Math.random() * 2 - 1 };
      setItems((list) => (list.length >= MAX_IN_AIR ? list : [...list, item]));
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setItems((list) => list.filter((x) => x.id !== id));
      }, FLIGHT_MS);
      timers.add(timer);
    };
    socket.on('reaction', add);
    return () => {
      socket.off('reaction', add);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [socket]);
  return (
    <div className={s.reactions} aria-hidden="true">
      {items.map((r) => (
        <span key={r.id} className={s.flying} style={{ '--x': r.x, '--drift': r.drift } as CSSProperties}>
          <span className={s.flyingEmoji}>{r.emoji}</span>
          <span className={s.flyingName}>{r.name}</span>
        </span>
      ))}
    </div>
  );
}
