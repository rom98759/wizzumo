import { useEffect, useRef, useState } from 'react';
import { api } from '../net/api.ts';
import type { Quiz } from '../../../shared/quiz.ts';
import { adminPath } from './nav.ts';
import { createSaver, draftStore, type SaveStatus } from './autosave.ts';
import { forServer, type Draft } from './editor.ts';

export type EditorSave = SaveStatus | 'idle' | 'invalid';

const store = draftStore(localStorage);
const clock = { setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms), clearTimeout: (h: unknown) => window.clearTimeout(h as number) };

/** What a tab tells the other tabs of this browser after saving a quiz. */
type Saved = { id: string; draft: Draft; version: string | null };
const CHANNEL = 'kl:quiz-saved';

/**
 * Valid drafts go to the server (create first, then update); every change is also kept in the
 * browser until the server has it, so an incomplete quiz or a lost connection never loses work.
 * Tabs of the same browser follow each other's saves, so an idle tab never holds a stale copy;
 * when two copies still collide (two edits at once, another device), the last save wins.
 */
export function useAutosave(initialId: string | null, draft: Draft, valid: boolean, loaded: Draft | null, onRemote: (draft: Draft) => void) {
  const [status, setStatus] = useState<EditorSave>('idle');
  const id = useRef(initialId);
  const version = useRef<string | null>(null);
  const invalidSince = useRef(false);
  const saver = useRef<ReturnType<typeof createSaver<Draft>> | null>(null);
  const seenLoaded = useRef<Draft | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const remote = useRef(onRemote);
  remote.current = onRemote;

  if (!saver.current) {
    const put = (quizId: string, value: Draft) => api.updateQuiz(quizId, value, version.current ?? undefined);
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
        let r = id.current ? await put(id.current, value) : await api.createQuiz(value);
        if (!r.ok && r.status === 409 && id.current) {
          // Saved elsewhere since this copy was loaded: this tab is the one being edited, so it wins.
          version.current = r.version ?? null;
          r = await put(id.current, value);
        }
        if (!r.ok) return r.status === 0 ? 'offline' : 'error';
        version.current = r.version ?? null;
        if (!id.current) {
          // The quiz now exists: further saves update it, and a reload opens it by its id.
          id.current = r.data.id;
          history.replaceState(null, '', adminPath({ view: 'edit', id: r.data.id }));
        }
        const { id: savedId, ...saved } = r.data as Quiz;
        channel.current?.postMessage({ id: savedId, draft: saved, version: version.current } satisfies Saved);
        return 'saved';
      },
    });
  }

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (e: MessageEvent<Saved>) => {
      const m = e.data;
      if (!m || m.id !== id.current || typeof m.draft !== 'object') return;
      version.current = m.version;
      // An edit of this tab still on its way will overwrite that copy anyway.
      if (saver.current!.busy() || invalidSince.current) return;
      store.clear(m.id);
      remote.current(m.draft);
    };
    return () => {
      ch.close();
      channel.current = null;
    };
  }, []);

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
    /** The version the editor was loaded from. */
    setVersion: (v: string | null) => {
      version.current = v;
    },
    retry: () => saver.current!.retry(),
    localDraft: () => store.load(id.current ?? 'new'),
    dropLocal: () => store.clear(id.current ?? 'new'),
  };
}
