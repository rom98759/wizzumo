import type { HostView } from '../../../shared/protocol.ts';
import type { Media } from '../../../shared/quiz.ts';

/**
 * Background music for the TV: instrumental tracks, CC0, played one after the other.
 * A track is { file served from web/public/music/, title, author } (credited in the README).
 */
export type Track = { url: string; title: string; author: string };
export const PLAYLIST: Track[] = [];
/** Background level: the room must still hear itself laugh. */
export const MUSIC_VOLUME = 0.35;

const hasSound = (m: Media | undefined) => !!m && m.type !== 'image';

/** Plays unless the TV is muted or the slide on screen has its own video, sound or YouTube clip. */
export function musicPlays(view: Pick<HostView, 'phase' | 'muted'> & Partial<{ question: { media: Media }; slide: { media: Media } }>): boolean {
  if (view.muted) return false;
  if ((view.phase === 'reading' || view.phase === 'answering') && hasSound(view.question?.media)) return false;
  if (view.phase === 'content' && hasSound(view.slide?.media)) return false;
  return true;
}

export function shuffled(n: number, random: () => number = Math.random): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const nextTrack = (i: number, n: number): number | null => (n === 0 ? null : (i + 1) % n);
