import { isOpinion, isOpinionType, type Answer, type OPINION_TYPES, type Question, type ScoredQuestion } from './quiz.ts';

export { isOpinion, isOpinionType } from './quiz.ts';
import * as choice from './questionTypes/choice.ts';
import * as slider from './questionTypes/slider.ts';
import * as open from './questionTypes/open.ts';
import * as order from './questionTypes/order.ts';
import * as pin from './pin.ts';

export { answerKey, normalizeText } from './text.ts';

// Above any real Wi-Fi or 4G round trip: the RTT comes from the client's ping replies, so a client that
// delays them could otherwise pretend to answer faster.
const MAX_LATENCY_COMPENSATION_MS = 300;

export function isScored(q: Question): q is Exclude<ScoredQuestion, { type: (typeof OPINION_TYPES)[number] }> {
  return !isOpinion(q) && q.type !== 'content';
}

/** 0..1 ; indices and orders must already be in the question's original order. */
export function accuracy(q: Question, a: Answer): number {
  switch (q.type) {
    case 'quiz':
    case 'true_false':
      return choice.accuracy(q, a);
    case 'slider':
      return slider.accuracy(q, a);
    case 'open':
      return open.accuracy(q, a);
    case 'order':
      return order.accuracy(q, a);
    case 'pin':
      return pin.accuracy(q, a);
    case 'poll':
    case 'word_cloud':
    case 'scale':
    case 'brainstorm':
    case 'content':
      return 0;
  }
}

/**
 * Time the player actually spent: the opening reached them half a round trip late and their
 * answer took another half to arrive. Capped so a fake huge latency cannot buy speed.
 */
export function answeredElapsedMs(p: { openedAt: number; receivedAt: number; rttMs: number }): number {
  const compensation = Math.min(Math.max(0, p.rttMs), MAX_LATENCY_COMPENSATION_MS);
  return Math.max(0, p.receivedAt - p.openedAt - compensation);
}

export function points(p: { accuracy: number; elapsedMs: number; timeLimitMs: number; multiplier: 0 | 1 | 2 }): number {
  if (p.accuracy <= 0 || p.multiplier === 0) return 0;
  const speedRatio = Math.min(1, Math.max(0, (p.timeLimitMs - p.elapsedMs) / p.timeLimitMs));
  return Math.round((500 + 500 * speedRatio) * p.accuracy) * p.multiplier;
}
