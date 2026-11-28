import { useEffect, useRef, useState } from 'react';
import { api } from '../net/api.ts';
import { adminPath } from './nav.ts';
import { createSaver, draftStore, type SaveStatus } from './autosave.ts';
import { forServer, type Draft } from './editor.ts';

export type EditorSave = SaveStatus | 'idle' | 'invalid';
/** The copy the server has after someone else saved it, offered instead of overwriting it. */
export type Conflict = { draft: Draft; version: string | null };

const store = draftStore(localStorage);
const clock = { setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms), clearTimeout: (h: unknown) => window.clearTimeout(h as number) };

/**
 * Valid drafts go to the server (create first, then update); every change is also kept in the
 * browser until the server has it, so an incomplete quiz or a lost connection never loses work.
 * Each save names the version it builds on, so a second tab cannot silently overwrite the first.
 */
export function useAutosave(initialId: string | null, draft: Draft, valid: boolean, loaded: Draft | null) {
  const [status, setStatus] = useState<EditorSave>('idle');
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const id = useRef(initialId);
  const version = useRef<string | null>(null);
  const invalidSince = useRef(false);
  const saver = useRef<ReturnType<typeof createSaver<Draft>> | null>(null);
  const seenLoaded = useRef<Draft | null>(null);

  if (!saver.current) {
    saver.current = createSaver<Draft>({
      clock,
      delayMs: 800,
      onStatus: (s) => {
        if (s === 'saved' && !invalidSince.current) {
          store.clear('new');
          if (id.current) store.clear(id.current);
        }
        setStatus(invalidSince.current && s === 'saved' ? 'invalid' : s);
      },
      send: async (value) => {
        const r = id.current ? await api.updateQuiz(id.current, value, version.current ?? undefined) : await api.createQuiz(value);
        if (!r.ok) {
          if (r.status === 409 && r.quiz) {
            const { id: _id, ...theirs } = r.quiz;
            setConflict({ draft: theirs, version: r.version ?? null });
            return 'conflict';
          }
          return r.status === 0 ? 'offline' : 'error';
        }
        version.current = r.version ?? null;
        if (!id.current) {
          // The quiz now exists: further saves update it, and a reload opens it by its id.
          id.current = r.data.id;
          history.replaceState(null, '', adminPath({ view: 'edit', id: r.data.id }));
        }
        return 'saved';
      },
    });
  }

  useEffect(() => {
    if (!loaded) return;
    // A draft that just came from the server (or the blank new quiz) is not a change to save;
    // coming back to it later with undo is one.
    const fresh = loaded !== seenLoaded.current;
    seenLoaded.current = loaded;
    if (fresh && draft === loaded) return;
    store.save(id.current ?? 'new', draft);
    invalidSince.current = !valid;
    if (valid) saver.current!.schedule(forServer(draft));
    else setStatus('invalid');
  }, [draft, valid, loaded]);

  // Leaving the editor sends what is still waiting instead of dropping it.
  useEffect(() => () => saver.current?.retry(), []);

  return {
    status,
    // read at render time: every save ends with a status change, which re-renders with the new id
    savedId: id.current,
    conflict,
    /** The version the editor was loaded from. */
    setVersion: (v: string | null) => {
      version.current = v;
    },
    /** Overwrite the other copy with this one, knowingly. */
    keepMine: () => {
      if (!conflict) return;
      version.current = conflict.version;
      setConflict(null);
      saver.current!.retry();
    },
    /** Drop this tab's changes and continue from the server copy; the caller loads `conflict.draft`. */
    takeTheirs: () => {
      if (!conflict) return;
      version.current = conflict.version;
      store.clear(id.current ?? 'new');
      setConflict(null);
      setStatus('saved');
    },
    retry: () => saver.current!.retry(),
    localDraft: () => store.load(id.current ?? 'new'),
    dropLocal: () => store.clear(id.current ?? 'new'),
  };
}
