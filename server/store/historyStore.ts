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

export function createHistoryStore(dataDir: string) {
  const file = path.join(dataDir, 'history.json');

  function list(): HistoryEntry[] {
    const data = readJson(file);
    return Array.isArray(data) ? (data as HistoryEntry[]) : [];
  }

  function add(e: Omit<HistoryEntry, 'id' | 'playedAt'>): void {
    const entry: HistoryEntry = { id: randomUUID(), playedAt: new Date().toISOString(), ...e };
    writeJsonAtomic(file, [entry, ...list()].slice(0, MAX_ENTRIES));
  }

  return { add, list };
}

export type HistoryStore = ReturnType<typeof createHistoryStore>;
