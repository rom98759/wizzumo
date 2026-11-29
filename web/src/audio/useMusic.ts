import { useEffect, useRef } from 'react';
import type { HostView } from '../../../shared/protocol.ts';
import { MUSIC_VOLUME, PLAYLIST, musicPlays, nextTrack, shuffled } from './music.ts';

const FADE_MS = 700;
const STEP_MS = 50;

/**
 * Background playlist on the TV. Browsers only allow sound after a first touch on the page:
 * until then the music waits, and starts on the first click or key press.
 */
export function useMusic(view: HostView | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const order = useRef<number[]>([]);
  const at = useRef(0);
  const fade = useRef<number | null>(null);
  const want = useRef(false);
  const wanted = !!view && PLAYLIST.length > 0 && musicPlays(view as Parameters<typeof musicPlays>[0]);

  const element = () => {
    if (!audio.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.volume = 0;
      order.current = shuffled(PLAYLIST.length);
      a.src = PLAYLIST[order.current[0]!]!.url;
      a.onended = () => {
        const next = nextTrack(at.current, PLAYLIST.length);
        if (next === null) return;
        at.current = next;
        a.src = PLAYLIST[order.current[next]!]!.url;
        if (want.current) void a.play().catch(() => undefined);
      };
      audio.current = a;
    }
    return audio.current;
  };

  const rampTo = (target: number, then?: () => void) => {
    const a = element();
    if (fade.current !== null) window.clearInterval(fade.current);
    const step = (MUSIC_VOLUME * STEP_MS) / FADE_MS;
    fade.current = window.setInterval(() => {
      const v = a.volume < target ? Math.min(target, a.volume + step) : Math.max(target, a.volume - step);
      a.volume = v;
      if (v === target) {
        window.clearInterval(fade.current!);
        fade.current = null;
        then?.();
      }
    }, STEP_MS);
  };

  const start = () => {
    const a = element();
    a.play().then(() => rampTo(MUSIC_VOLUME), () => undefined);
  };

  useEffect(() => {
    want.current = wanted;
    if (PLAYLIST.length === 0) return;
    if (wanted) start();
    else if (audio.current) rampTo(0, () => audio.current?.pause());
  }, [wanted]);

  useEffect(() => {
    const unlock = () => want.current && audio.current?.paused !== false && start();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (fade.current !== null) window.clearInterval(fade.current);
      audio.current?.pause();
    };
  }, []);
}
