import { t } from '../i18n/fr.ts';

type ScreenView = { phase: string; progress?: { index: number; total: number }; answered?: boolean | number; paused?: boolean };

/** Changes exactly when the app shows a different screen (not on every view update, like a vote count). */
export const screenKey = (v: ScreenView): string =>
  `${v.phase}:${v.progress?.index ?? '-'}:${typeof v.answered === 'boolean' ? v.answered : '-'}:${!!v.paused}`;

/** What a screen reader hears when the screen changes under a focus that stayed put. */
export function screenAnnouncement(v: ScreenView): string {
  const names = t.remote.phase;
  const phase = v.paused ? t.status.paused : v.phase in names ? String(names[v.phase as keyof typeof names]) : '';
  return v.progress ? `${phase} · ${t.progress(v.progress.index + 1, v.progress.total)}` : phase;
}
