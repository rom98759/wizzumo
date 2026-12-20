import type { PublicQuestion } from '../../../shared/protocol.ts';
import { TRUE_FALSE_OPTIONS, type Answer } from '../../../shared/quiz.ts';
import { t } from '../i18n/fr.ts';

export function toggleChoice(selected: number[], i: number, multi: boolean): number[] {
  if (!multi) return [i];
  return selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i].sort((a, b) => a - b);
}

/** Decimal places of the step, so 0.1 * 3 lands on 0.3 and not 0.30000000000000004. */
const decimals = (step: number) => (String(step).split('.')[1] ?? '').length;

export function snapSlider(v: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, v));
  const snapped = Math.min(max, min + Math.round((clamped - min) / step) * step);
  return Number(snapped.toFixed(decimals(step)));
}

export function moveItem(order: number[], from: number, dir: -1 | 1): number[] {
  const to = from + dir;
  if (from < 0 || to < 0 || to >= order.length || from >= order.length) return order;
  const next = [...order];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export type DraftAnswer = { choices?: number[]; value?: number; text?: string; order?: number[]; words?: string[]; point?: { x: number; y: number }; ideas?: string[]; votes?: number[] };

/** The answer to send, or null while the draft cannot be submitted. */
export function buildAnswer(q: PublicQuestion, d: DraftAnswer): Answer | null {
  switch (q.type) {
    case 'quiz':
    case 'poll':
    case 'true_false':
      return d.choices && d.choices.length > 0 ? { choices: d.choices } : null;
    case 'slider':
      return typeof d.value === 'number' ? { value: snapSlider(d.value, q.min, q.max, q.step) } : null;
    case 'open': {
      const text = d.text?.trim() ?? '';
      return text ? { text: text.slice(0, q.maxLength) } : null;
    }
    case 'order':
      return d.order && d.order.length === q.items.length ? { order: d.order } : null;
    case 'word_cloud': {
      const words = (d.words ?? []).map((w) => w.trim().slice(0, q.maxLength)).filter(Boolean).slice(0, q.maxWords);
      return words.length > 0 ? { words } : null;
    }
    case 'scale':
      return typeof d.value === 'number' ? { value: d.value } : null;
    case 'brainstorm': {
      if (q.stage === 'vote') return d.votes && d.votes.length > 0 ? { votes: d.votes.slice(0, q.votes) } : null;
      const ideas = (d.ideas ?? []).map((w) => w.trim().slice(0, q.maxLength)).filter(Boolean).slice(0, q.maxIdeas);
      return ideas.length > 0 ? { ideas } : null;
    }
    case 'pin':
      return d.point ? { x: d.point.x, y: d.point.y } : null;
  }
}

export type Prefs = { compact: boolean };
const PREF_KEY = 'kl:pref:compact';

export function loadPrefs(storage: Pick<Storage, 'getItem'>): Prefs {
  try {
    // the question is already on the TV: by default the phone shows only the answer buttons
    const v: unknown = JSON.parse(storage.getItem(PREF_KEY) ?? 'true');
    return { compact: v !== false };
  } catch {
    return { compact: true };
  }
}

export function savePrefs(storage: Pick<Storage, 'setItem'>, prefs: Prefs): void {
  storage.setItem(PREF_KEY, JSON.stringify(prefs.compact));
}

const grouped = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });
const plain = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6, useGrouping: false });

/** Slider values: no thousands space under 10 000, so a year reads "1900", not "1 900". */
export const formatValue = (n: number): string => (Math.abs(n) < 10_000 ? plain : grouped).format(n);

/** The answer the player sent, in words, shown while they wait for the reveal. */
export function answerSummary(q: PublicQuestion, a: Answer): string {
  if ('choices' in a) {
    const labels = q.type === 'true_false' ? TRUE_FALSE_OPTIONS : 'options' in q ? q.options : [];
    return a.choices.map((i) => labels[i] ?? '?').join(', ');
  }
  if ('value' in a) return q.type === 'slider' && q.unit ? `${formatValue(a.value)} ${q.unit}` : formatValue(a.value);
  if ('text' in a) return `« ${a.text.trim()} »`;
  if ('words' in a) return a.words.map((w) => `« ${w} »`).join(', ');
  if ('ideas' in a) return a.ideas.map((w) => `« ${w} »`).join(', ');
  if ('votes' in a) return t.answer.votesSent(a.votes.length);
  if ('x' in a) return t.answer.pinPlaced;
  return q.type === 'order' && 'order' in a ? a.order.map((i) => q.items[i] ?? '?').join(' → ') : '';
}

/**
 * The Enter key of the phone keyboard: « next » while another word can follow, else « send ». It depends on the
 * words already kept only, never on the text being typed: Android restarts the keyboard when the hint changes
 * under the finger, and the letters being composed are lost.
 */
export const enterHint = (max: number, kept: number): 'next' | 'send' => (kept + 1 < max ? 'next' : 'send');
