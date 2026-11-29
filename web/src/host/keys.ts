import type { Phase } from '../../../shared/protocol.ts';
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

export function nextLabel(phase: Phase): string {
  return phase === 'podium' ? '' : t.host.next[phase];
}
