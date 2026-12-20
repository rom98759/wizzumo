import type { Answer, SliderQuestion } from '../quiz.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

const MAX_STEPS = 10_000;
const EDGE = 1e-9;

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const base = readBase(r);
  const min = r.number('min', {});
  const max = r.number('max', {});
  const step = r.number('step', { def: 1 });
  const correct = r.number('correct', {});
  const range = max - min;
  const margin = r.number('margin', { def: Math.max(0, range * 0.1) });

  if (min >= max) r.fail('max', 'Le maximum doit être plus grand que le minimum.');
  if (step <= 0) r.fail('step', 'Le pas doit être positif.');
  else if (range > 0 && range / step > MAX_STEPS) r.fail('step', `Trop de crans (${MAX_STEPS} maximum) : augmente le pas.`);
  if (correct < min || correct > max) r.fail('correct', 'La bonne réponse doit être entre le minimum et le maximum.');
  if (margin < 0 || (range > 0 && margin > range)) r.fail('margin', "La marge doit être entre 0 et l'étendue du curseur.");

  const value: SliderQuestion = {
    type: 'slider',
    ...base,
    min,
    max,
    step,
    correct,
    margin,
    unit: r.text('unit', { max: LIMITS.unit }),
    strict: r.bool('strict', false),
  };
  return { value, issues };
}

export function accuracy(q: SliderQuestion, a: Answer): number {
  if (!('value' in a) || typeof a.value !== 'number' || !Number.isFinite(a.value)) return 0;
  // decimal steps: 0.62 - 0.58 is 0.04000000000000003, still on the edge of a 0.04 margin
  const diff = Math.abs(a.value - q.correct) - q.margin;
  if (diff <= EDGE * Math.max(1, Math.abs(q.correct), q.margin)) return 1;
  if (q.strict || q.margin === 0) return 0;
  return Math.max(0, 1 - diff / q.margin);
}
