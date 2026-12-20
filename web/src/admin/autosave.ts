import { DEFAULT_THEME, normalizeThemeId } from '../../../shared/themes.ts';
import type { Draft } from './editor.ts';

type Clock = { setTimeout(fn: () => void, ms: number): unknown; clearTimeout(handle: unknown): void };

export type SaveResult = 'saved' | 'error' | 'offline';
export type SaveStatus = 'pending' | 'saving' | SaveResult;

/**
 * Debounced saving with at most one request in flight: edits made while a save runs are queued
 * and only the newest value is sent next, so an older save can never land after a newer one.
 */
export function createSaver<T>({ send, clock, delayMs, onStatus }: {
  send: (value: T) => Promise<SaveResult>;
  clock: Clock;
  delayMs: number;
  onStatus: (status: SaveStatus) => void;
}) {
  let latest: { value: T } | null = null;
  let lastSent: { value: T } | null = null;
  let timer: unknown = null;
  let inFlight = false;
  let disposed = false;
  let status: SaveStatus | null = null;
  const report = (next: SaveStatus) => {
    if (next !== status) onStatus((status = next));
  };

  const run = () => {
    timer = null;
    if (inFlight || !latest || disposed) return;
    const job = latest;
    latest = null;
    lastSent = job;
    inFlight = true;
    report('saving');
    void send(job.value).then((result) => {
      inFlight = false;
      if (disposed) return;
      if (latest) return run();
      report(result);
    });
  };

  return {
    schedule(value: T) {
      latest = { value };
      report('pending');
      if (timer !== null) clock.clearTimeout(timer);
      timer = clock.setTimeout(run, delayMs);
    },
    /** Sends the last value again right away (after an error, or before leaving). */
    retry() {
      if (!latest && lastSent) latest = lastSent;
      if (timer !== null) clock.clearTimeout(timer);
      run();
    },
    /** True while an edit waits or a save runs: a copy saved elsewhere must not replace it. */
    busy() {
      return inFlight || latest !== null || timer !== null;
    },
    dispose() {
      disposed = true;
      if (timer !== null) clock.clearTimeout(timer);
    },
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type LocalDraft = { draft: Draft; savedAt: number };

const key = (id: string) => `kl:draft:${id}`;

const isDraft = (v: unknown): v is Draft => {
  const d = v as Draft | null;
  return !!d && typeof d.title === 'string' && typeof d.theme === 'string' && Array.isArray(d.questions);
};

// A draft kept from an older version may name a theme that was renamed since, and has no light/dark choice.
const revive = (d: Draft): Draft => ({ ...d, theme: normalizeThemeId(d.theme) ?? DEFAULT_THEME, dark: d.dark === true });

/** Unsaved work kept in the browser, per quiz id (`new` for a quiz the server has not seen yet). */
export function draftStore(storage: Store, now: () => number = Date.now) {
  return {
    save(id: string, draft: Draft) {
      try {
        storage.setItem(key(id), JSON.stringify({ draft, savedAt: now() }));
      } catch {
        // storage full or disabled: the server copy is still the reference
      }
    },
    load(id: string): LocalDraft | null {
      try {
        const v = JSON.parse(storage.getItem(key(id)) ?? 'null') as Partial<LocalDraft> | null;
        return v && typeof v.savedAt === 'number' && isDraft(v.draft) ? { draft: revive(v.draft), savedAt: v.savedAt } : null;
      } catch {
        return null;
      }
    },
    clear(id: string) {
      storage.removeItem(key(id));
    },
  };
}
