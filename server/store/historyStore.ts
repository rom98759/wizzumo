import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { GameMode } from '../../shared/protocol.ts';
import { readJson, writeJsonAtomic } from './atomic.ts';

export type HistoryEntry = {
  id: string;
  quizId: string;
  quizTitle: string;
  playedAt: string;
  mode: GameMode;
  players: { name: string; avatar: string; score: number; rank: number; team: string | null }[];
  teams: { name: string; score: number; rank: number }[];
};

const MAX_ENTRIES = 100;

export function createHistoryStore(dataDir: string, warn: (message: string) => void = console.warn) {
  const file = path.join(dataDir, 'history.json');

  function list(): HistoryEntry[] {
    const data = readJson(file);
    return Array.isArray(data) ? (data as HistoryEntry[]) : [];
  }

  function add(e: Omit<HistoryEntry, 'id' | 'playedAt'>): void {
    // An unreadable history is moved aside rather than overwritten, so it can still be repaired by hand.
    if (fs.existsSync(file) && !Array.isArray(readJson(file))) {
      const aside = path.join(dataDir, `history.corrupt-${Date.now()}.json`);
      fs.renameSync(file, aside);
      warn(`history file was unreadable: kept as ${aside}, starting a new one`);
    }
    const entry: HistoryEntry = { id: randomUUID(), playedAt: new Date().toISOString(), ...e };
    writeJsonAtomic(file, [entry, ...list()].slice(0, MAX_ENTRIES));
  }

  return { add, list };
}

export type HistoryStore = ReturnType<typeof createHistoryStore>;
