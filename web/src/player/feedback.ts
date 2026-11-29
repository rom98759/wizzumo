import type { MyResult, PublicQuestion, Reveal } from '../../../shared/protocol.ts';
import { TRUE_FALSE_OPTIONS, isOpinionType } from '../../../shared/quiz.ts';
import { formatValue as num } from './answer.ts';


export type Tone = 'ok' | 'partial' | 'ko' | 'neutral';

export function resultTone(r: MyResult, q: PublicQuestion): Tone {
  if (isOpinionType(q.type)) return 'neutral';
  if (!r.answered || r.accuracy <= 0) return 'ko';
  return r.accuracy < 1 ? 'partial' : 'ok';
}

export function vibrationPattern(tone: Tone): number[] {
  if (tone === 'ok') return [40];
  if (tone === 'ko') return [80, 60, 80];
  return [];
}


/** The expected answer as one line of text, for the "Raté" screen. */
export function correctText(q: PublicQuestion, reveal: Reveal | null): string | null {
  if (!reveal) return null;
  switch (reveal.kind) {
    case 'choice': {
      const options: readonly string[] = q.type === 'true_false' ? TRUE_FALSE_OPTIONS : q.type === 'quiz' ? q.options : [];
      return reveal.correct.map((i) => options[i]).filter(Boolean).join(' · ') || null;
    }
    case 'slider':
      return q.type === 'slider' && q.unit ? `${num(reveal.correct)} ${q.unit}` : num(reveal.correct);
    case 'open':
      return reveal.accepted[0] ?? null;
    case 'order':
      return q.type === 'order' ? reveal.correctOrder.map((i) => q.items[i]).join(' → ') : null;
    case 'pin':
      return reveal.label || null;
    case 'cloud':
    case 'scale':
    case 'brainstorm':
      return null;
  }
}
