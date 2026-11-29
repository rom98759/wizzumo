import { useEffect, useRef } from 'react';
import type { HostView } from '../../../shared/protocol.ts';
import { revealDelayMs } from '../host/reveal.ts';
import { SAMPLES, type SfxName } from './sfx.ts';
import { lobbyLoop, play, playBuffer } from './synth.ts';

/**
 * Browsers only allow sound after a user gesture: the first click or key press on the TV unlocks it.
 * Everything goes through one gain node so `muted` cuts sounds already playing too.
 */
export function useSfx(view: HostView | null) {
  const ctx = useRef<AudioContext | null>(null);
  const out = useRef<GainNode | null>(null);
  const buffers = useRef(new Map<SfxName, AudioBuffer>());
  const muted = view?.muted ?? false;

  useEffect(() => {
    const unlock = () => {
      if (!ctx.current) {
        ctx.current = new AudioContext();
        out.current = ctx.current.createGain();
        out.current.connect(ctx.current.destination);
        loadSamples(ctx.current, buffers.current);
      }
      void ctx.current.resume();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (out.current) out.current.gain.value = muted ? 0 : 1;
  }, [muted]);

  const fire = (name: SfxName) => {
    if (!ctx.current || !out.current || muted || ctx.current.state !== 'running') return;
    const buffer = buffers.current.get(name);
    if (buffer) playBuffer(ctx.current, buffer, SAMPLES[name]?.gain ?? 1, out.current);
    else play(ctx.current, name, out.current);
  };

  const phase = view?.phase;
  const index = view && 'progress' in view ? view.progress.index : -1;
  const players = view?.players.length ?? 0;
  const prevPlayers = useRef(players);

  // Lobby: soft loop + a blip for each newcomer.
  useEffect(() => {
    if (phase !== 'lobby' || !ctx.current || !out.current || muted) return;
    return lobbyLoop(ctx.current, out.current);
  }, [phase, muted]);
  useEffect(() => {
    if (phase === 'lobby' && players > prevPlayers.current) fire('join');
    prevPlayers.current = players;
  });

  useEffect(() => {
    if (!view) return;
    if (phase === 'answering') fire('tension');
    if (phase === 'podium') fire('fanfare');
    if (phase === 'leaderboard' && view.phase === 'leaderboard' && view.facts.some((f) => f.kind === 'overtake')) fire('overtake');
    if (phase === 'reveal' && view.phase === 'reveal' && view.reveal.kind !== 'poll') {
      const name = view.facts.some((f) => f.kind === 'nobody') ? 'wrong' : 'correct';
      const id = setTimeout(() => fire(name), revealDelayMs());
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire on phase/question changes only
  }, [phase, index]);

  // Last 5 seconds tick.
  const remaining = view && view.phase === 'answering' ? view.remainingMs : 0;
  useEffect(() => {
    if (phase !== 'answering' || view?.paused) return;
    const end = performance.now() + remaining;
    const id = setInterval(() => {
      const left = end - performance.now();
      if (left > 0 && left <= 5000) fire('tick');
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index, remaining, view?.paused]);
}

/** A file that fails to load or decode just leaves the synthesised sound in place. */
function loadSamples(ctx: AudioContext, into: Map<SfxName, AudioBuffer>): void {
  for (const [name, sample] of Object.entries(SAMPLES) as [SfxName, { url: string }][]) {
    void fetch(sample.url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => into.set(name, buffer))
      .catch(() => undefined);
  }
}
