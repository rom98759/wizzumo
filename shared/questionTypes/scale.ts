import type { Scale, ScaleQuestion } from '../quiz.ts';
import { SCALES } from '../scale.ts';
import { LIMITS, readBase, reader, type Raw, type ValidationIssue } from './fields.ts';

export function validate(raw: Raw, path: string) {
  const issues: ValidationIssue[] = [];
  const r = reader(raw, path, issues);
  const rawScale = raw.scale ?? '1-5';
  if (!SCALES.includes(rawScale as Scale)) r.fail('scale', `L’échelle doit être ${SCALES.map((s) => `« ${s} »`).join(' ou ')}.`);
  const value: ScaleQuestion = {
    type: 'scale',
    ...readBase(r),
    scale: SCALES.includes(rawScale as Scale) ? (rawScale as Scale) : '1-5',
    low: r.text('low', { max: LIMITS.scaleLabel, def: '' }),
    high: r.text('high', { max: LIMITS.scaleLabel, def: '' }),
  };
  return { value, issues };
}
