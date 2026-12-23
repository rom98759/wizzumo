import type { ValidationIssue } from '../../../shared/validation.ts';
import { LIMITS } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import type { HistoryEntry } from '../net/api.ts';

/** "Question 3 : message" — the author fixes problems by slide, never by JSON path. */
export function issueLines(issues: ValidationIssue[]): string[] {
  return issues.map(({ path, message }) => {
    const slide = /^questions\.(\d+)/.exec(path);
    if (slide) return `${ta.admin.questionN(Number(slide[1]) + 1)} : ${message}`;
    if (path === 'title') return `${ta.admin.titleLabel} : ${message}`;
    return message;
  });
}

export function copyTitle(title: string): string {
  const suffix = ` ${ta.admin.copySuffix}`;
  return title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
}

/** Web links or files uploaded to this server; anything else (relative names, other schemes) is refused. */
export function imageUrl(input: string): string | null {
  const url = input.trim();
  if (url.startsWith('/uploads/')) return url;
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : null;
}

export function uploadError(status: number): string {
  if (status === 413) return ta.media.tooBig;
  if (status === 400) return ta.media.badType;
  if (status === 401) return t.picker.authLost;
  return status === 0 ? ta.admin.networkError : ta.admin.actionFailed;
}

export function gameSummary(g: HistoryEntry): { players: number; winner: string | null; score: number } {
  const first = g.mode === 'teams' ? g.teams.find((x) => x.rank === 1) : g.players.find((p) => p.rank === 1);
  if (!first) return { players: g.players.length, winner: null, score: 0 };
  return { players: g.players.length, winner: 'avatar' in first ? `${first.avatar} ${first.name}` : first.name, score: first.score };
}

/** The server's JSON body limit (express `1mb`): bigger files are refused before being sent. */
export const IMPORT_MAX_BYTES = 1024 * 1024;

export function importError(status: number): string {
  if (status === 413) return ta.admin.importTooBig;
  if (status === 401) return t.picker.authLost;
  return status === 0 ? ta.admin.networkError : ta.admin.actionFailed;
}

export type QuizSort = 'recent' | 'title';
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/** Search ignores accents and case; "recent" puts the last edited quiz first. */
export function findQuizzes<Q extends { title: string; updatedAt: number }>(list: Q[], query: string, sort: QuizSort): Q[] {
  const q = fold(query);
  const found = q ? list.filter((x) => fold(x.title).includes(q)) : [...list];
  return found.sort(sort === 'recent' ? (a, b) => b.updatedAt - a.updatedAt : (a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
}

type InFolder = { folder: string | null };

export function foldersOf(list: readonly InFolder[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { folder } of list) if (folder) counts.set(folder, (counts.get(folder) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

/** `folder`: null = every quiz, '' = those in no folder. A choice that matches nothing any more shows everything. */
export function inFolder<Q extends InFolder>(list: Q[], folder: string | null): Q[] {
  if (folder === null) return list;
  const found = list.filter((q) => (q.folder ?? '') === folder);
  return found.length > 0 ? found : list;
}

const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
const DAY_YEAR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** When a quiz was last saved, as short as the distance allows: the hour for today and yesterday, the year only if it is not this one. */
export function modifiedLabel(at: number, now: number = Date.now()): string {
  const day = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.round((day(now) - day(at)) / 86_400_000);
  if (days <= 0) return ta.admin.modifiedToday(TIME.format(at));
  if (days === 1) return ta.admin.modifiedYesterday(TIME.format(at));
  return ta.admin.modifiedOn((new Date(at).getFullYear() === new Date(now).getFullYear() ? DAY : DAY_YEAR).format(at));
}
