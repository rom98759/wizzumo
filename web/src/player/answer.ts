import type { PublicQuestion } from '../../../shared/protocol.ts';
import type { Answer } from '../../../shared/quiz.ts';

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

export type DraftAnswer = { choices?: number[]; value?: number; text?: string; order?: number[] };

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
  }
}

export type Prefs = { compact: boolean };
const PREF_KEY = 'kl:pref:compact';

export function loadPrefs(storage: Pick<Storage, 'getItem'>): Prefs {
  try {
    const v: unknown = JSON.parse(storage.getItem(PREF_KEY) ?? 'false');
    return { compact: v === true };
  } catch {
    return { compact: false };
  }
}

export function savePrefs(storage: Pick<Storage, 'setItem'>, prefs: Prefs): void {
  storage.setItem(PREF_KEY, JSON.stringify(prefs.compact));
}
