/**
 * Undo history for the editor. Each change is recorded under a key: changes with the same key
 * less than MERGE_MS apart are one step (typing a word is one undo, not one per letter), an empty
 * key is always its own step, and a null key changes the present without being an undo step.
 */
export type History<S> = { past: S[]; present: S; future: S[]; key: string | null; at: number };

const LIMIT = 100;
const MERGE_MS = 1000;

export const initHistory = <S>(present: S): History<S> => ({ past: [], present, future: [], key: null, at: 0 });

export function record<S>(h: History<S>, next: S, key: string | null, at: number): History<S> {
  if (next === h.present) return h;
  if (key === null) return { ...h, present: next };
  if (key !== '' && key === h.key && at - h.at < MERGE_MS) return { ...h, present: next, future: [], at };
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [], key, at };
}

export function undo<S>(h: History<S>): History<S> {
  const prev = h.past.at(-1);
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: prev as S, future: [h.present, ...h.future], key: null, at: 0 };
}

export function redo<S>(h: History<S>): History<S> {
  if (h.future.length === 0) return h;
  const [next, ...future] = h.future;
  return { past: [...h.past, h.present], present: next as S, future, key: null, at: 0 };
}
