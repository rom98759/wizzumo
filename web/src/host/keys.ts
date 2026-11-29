import type { HostView, Phase } from '../../../shared/protocol.ts';
import { t } from '../i18n/fr.ts';

export type HostAction = 'next' | 'pause' | 'mute' | 'fullscreen' | 'nextTrack';

export function hostAction(key: string, phase: Phase, players: number): HostAction | null {
  if (key === ' ' || key === 'Enter') {
    if (phase === 'podium' || (phase === 'lobby' && players === 0)) return null;
    return 'next';
  }
  const k = key.toLowerCase();
  if (k === 'p') return phase === 'reading' || phase === 'answering' ? 'pause' : null;
  if (k === 'm') return 'mute';
  if (k === 'f') return 'fullscreen';
  if (k === 'n') return 'nextTrack';
  return null;
}

/** A brainstorm's idea round: « next » moves on to the vote, not to the correction. */
export const isIdeaRound = (view: HostView): boolean => view.phase === 'answering' && view.question.type === 'brainstorm' && view.question.stage === 'ideas';

export function nextLabel(phase: Phase, ideaRound = false): string {
  if (ideaRound && phase === 'answering') return t.remote.skipToVote;
  return phase === 'podium' ? '' : t.host.next[phase];
}
