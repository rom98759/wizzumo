import type { ValidationIssue } from '../../../shared/validation.ts';
import { LIMITS } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';
import type { HistoryEntry } from '../net/api.ts';

/** "Question 3 : message" — the author fixes problems by slide, never by JSON path. */
export function issueLines(issues: ValidationIssue[]): string[] {
  return issues.map(({ path, message }) => {
    const slide = /^questions\.(\d+)/.exec(path);
    if (slide) return `${t.admin.questionN(Number(slide[1]) + 1)} : ${message}`;
    if (path === 'title') return `${t.admin.titleLabel} : ${message}`;
    return message;
  });
}

export function copyTitle(title: string): string {
  const suffix = ` ${t.admin.copySuffix}`;
  return title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
}

/** Web links or files uploaded to this server; anything else (relative names, other schemes) is refused. */
export function imageUrl(input: string): string | null {
  const url = input.trim();
  if (url.startsWith('/uploads/')) return url;
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : null;
}

export function uploadError(status: number): string {
  if (status === 413) return t.media.tooBig;
  if (status === 400) return t.media.badType;
  if (status === 401) return t.picker.authLost;
  return status === 0 ? t.admin.networkError : t.admin.actionFailed;
}

export function gameSummary(g: HistoryEntry): { players: number; winner: string | null; score: number } {
  const first = g.mode === 'teams' ? g.teams.find((x) => x.rank === 1) : g.players.find((p) => p.rank === 1);
  if (!first) return { players: g.players.length, winner: null, score: 0 };
  return { players: g.players.length, winner: 'avatar' in first ? `${first.avatar} ${first.name}` : first.name, score: first.score };
}
