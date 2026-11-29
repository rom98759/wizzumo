import type { HostView } from '../../../shared/protocol.ts';
import type { Media } from '../../../shared/quiz.ts';
import { TRACKS, type Track } from '../../../shared/music.ts';

/** Background level: the room must still hear itself laugh. */
export const MUSIC_VOLUME = 0.35;

const hasSound = (m: Media | undefined) => !!m && m.type !== 'image';

type MusicView = Pick<HostView, 'phase' | 'muted' | 'music'> & Partial<{ question: { media: Media }; slide: { media: Media } }>;

/** Plays unless the music or the TV sound is off, or the slide on screen has its own video, sound or YouTube clip. */
export function musicPlays(view: MusicView): boolean {
  if (view.muted || !view.music.on || view.music.track === null) return false;
  if ((view.phase === 'reading' || view.phase === 'answering') && hasSound(view.question?.media)) return false;
  if (view.phase === 'content' && hasSound(view.slide?.media)) return false;
  return true;
}

/** The track the room has chosen, if any. */
export const currentTrack = (view: Pick<HostView, 'music'>): Track | null => (view.music.track === null ? null : (TRACKS[view.music.track] ?? null));
