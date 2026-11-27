import { SFX, type SfxName } from './sfx.ts';

export function play(ctx: AudioContext, name: SfxName, out: AudioNode = ctx.destination): void {
  const t0 = ctx.currentTime + 0.01;
  for (const n of SFX[name]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.type;
    osc.frequency.value = n.freq;
    // Short attack and exponential release avoid clicks.
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(n.gain, t0 + n.at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
    osc.connect(g).connect(out);
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.dur + 0.02);
  }
}

const LOOP_BASS = [131, 165, 196, 165, 147, 175, 220, 175];

/** Soft waiting-room bass line; returns a stop function. */
export function lobbyLoop(ctx: AudioContext, out: AudioNode = ctx.destination): () => void {
  let step = 0;
  const id = setInterval(() => {
    const t0 = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = LOOP_BASS[step++ % LOOP_BASS.length]!;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    osc.connect(g).connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.4);
  }, 400);
  return () => clearInterval(id);
}
