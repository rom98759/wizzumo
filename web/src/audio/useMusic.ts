import { useEffect, useRef, useState } from 'react';
import type { HostView } from '../../../shared/protocol.ts';
import { trackUrl } from '../../../shared/music.ts';
import { MUSIC_VOLUME, currentTrack, musicPlays } from './music.ts';

const FADE_MS = 700;
const STEP_MS = 50;

/**
 * Background playlist on the TV. The room decides which track plays (so the remote can show and skip it);
 * this hook plays it, fades between tracks and asks for the next one when a track ends.
 * Browsers only allow sound after a first touch on the page: until then the music waits.
 * Returns whether the music is actually audible, for the "now playing" label.
 */
export function useMusic(view: HostView | null, onEnded: (track: number) => void): boolean {
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<number | null>(null);
  const want = useRef(false);
  const ended = useRef(onEnded);
  ended.current = onEnded;
  const [audible, setAudible] = useState(false);
  const track = view ? view.music.track : null;
  const wanted = !!view && musicPlays(view as Parameters<typeof musicPlays>[0]);

  const element = () => {
    if (!audio.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.volume = 0;
      a.onplaying = () => setAudible(true);
      a.onpause = () => setAudible(false);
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
    if (!a.src) return;
    a.play().then(() => rampTo(MUSIC_VOLUME), () => undefined);
  };

  // a new track: fade the old one out, then start the new one if the music should play
  useEffect(() => {
    if (!view || track === null) return;
    const a = element();
    const url = trackUrl(currentTrack(view)!);
    if (a.src.endsWith(url)) return;
    const load = () => {
      a.src = url;
      a.onended = () => ended.current(track);
      if (want.current) start();
    };
    if (a.paused || a.volume === 0) load();
    else rampTo(0, load);
  }, [track]);

  useEffect(() => {
    want.current = wanted;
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

  return audible && wanted;
}
