import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ArchivedResults, GameMode } from '../../shared/protocol.ts';
import { readJson, writeJsonAtomic } from './atomic.ts';

export type HistoryEntry = {
  id: string;
  quizId: string;
  quizTitle: string;
  playedAt: string;
  mode: GameMode;
  players: { name: string; avatar: string; score: number; rank: number; team: string | null }[];
  teams: { name: string; score: number; rank: number }[];
  /** true when the game's full results were kept (history/<id>.json) */
  details?: true;
};

const MAX_ENTRIES = 100;

// Entry ids are server-made UUIDs; checking the shape keeps a request from naming any other file.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function createHistoryStore(dataDir: string, warn: (message: string) => void = console.warn) {
  const file = path.join(dataDir, 'history.json');
  const dir = path.join(dataDir, 'history');
  const resultsFile = (id: string) => path.join(dir, `${id}.json`);

  function list(): HistoryEntry[] {
    const data = readJson(file);
    return Array.isArray(data) ? (data as HistoryEntry[]) : [];
  }

  function add(e: Omit<HistoryEntry, 'id' | 'playedAt' | 'details'>, results?: ArchivedResults): void {
    // An unreadable history is moved aside rather than overwritten, so it can still be repaired by hand.
    if (fs.existsSync(file) && !Array.isArray(readJson(file))) {
      const aside = path.join(dataDir, `history.corrupt-${Date.now()}.json`);
      fs.renameSync(file, aside);
      warn(`history file was unreadable: kept as ${aside}, starting a new one`);
    }
    const entry: HistoryEntry = { id: randomUUID(), playedAt: new Date().toISOString(), ...e, ...(results ? { details: true as const } : {}) };
    // The results are written first: a listed game never points at a missing file.
    if (results) writeJsonAtomic(resultsFile(entry.id), results);
    const all = [entry, ...list()];
    writeJsonAtomic(file, all.slice(0, MAX_ENTRIES));
    for (const old of all.slice(MAX_ENTRIES)) if (old.details && ID.test(old.id)) fs.rmSync(resultsFile(old.id), { force: true });
  }

  function results(id: string): ArchivedResults | null {
    if (!ID.test(id)) return null;
    return (readJson(resultsFile(id)) as ArchivedResults | undefined) ?? null;
  }

  return { add, list, results };
}

export type HistoryStore = ReturnType<typeof createHistoryStore>;
