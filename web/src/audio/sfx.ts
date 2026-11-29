export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type Note = { freq: number; at: number; dur: number; type: Wave; gain: number };
export type SfxName = 'tick' | 'tension' | 'correct' | 'wrong' | 'overtake' | 'fanfare' | 'join';

const seq = (freqs: number[], step: number, dur: number, type: Wave, gain: number): Note[] =>
  freqs.map((freq, i) => ({ freq, at: i * step, dur, type, gain }));

/** Synthesised with Web Audio: no audio files to ship or license. */
export const SFX: Record<SfxName, Note[]> = {
  tick: [{ freq: 1200, at: 0, dur: 0.04, type: 'square', gain: 0.05 }],
  tension: seq([220, 233, 247, 262], 0.25, 0.22, 'triangle', 0.12),
  correct: seq([523, 659, 784], 0.09, 0.16, 'triangle', 0.2),
  wrong: [
    { freq: 196, at: 0, dur: 0.22, type: 'sawtooth', gain: 0.1 },
    { freq: 147, at: 0.2, dur: 0.35, type: 'sawtooth', gain: 0.1 },
  ],
  overtake: seq([392, 523, 784], 0.07, 0.12, 'square', 0.08),
  fanfare: [
    ...seq([523, 523, 523], 0.14, 0.12, 'square', 0.12),
    { freq: 659, at: 0.45, dur: 0.5, type: 'square', gain: 0.14 },
    { freq: 523, at: 0.45, dur: 0.5, type: 'triangle', gain: 0.12 },
    { freq: 784, at: 1.0, dur: 0.8, type: 'triangle', gain: 0.16 },
  ],
  join: seq([880, 1320], 0.06, 0.08, 'sine', 0.12),
};

/**
 * Recorded sounds that replace a synthesised one when the file loads (else the notes above play).
 * tension: "jingles_HIT03" by Kenney (kenney.nl, CC0), loudness-normalised.
 * gain: matched by ear to the synthesised sounds, which peak far below a normalised file.
 */
export const SAMPLES: Partial<Record<SfxName, { url: string; gain: number }>> = {
  tension: { url: '/sfx/tension.ogg', gain: 0.4 },
};
