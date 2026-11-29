import type { Scale } from './quiz.ts';

export const SCALES: readonly Scale[] = ['1-5', '0-10'];
const RANGE: Record<Scale, { min: number; max: number }> = { '1-5': { min: 1, max: 5 }, '0-10': { min: 0, max: 10 } };
/** NPS groups on the 0-10 scale: 0-6 detractors, 7-8 passives, 9-10 promoters */
const PASSIVE_FROM = 7;
const PROMOTER_FROM = 9;

export const scaleMin = (scale: Scale) => RANGE[scale].min;
export const scaleMax = (scale: Scale) => RANGE[scale].max;

export function scaleValues(scale: Scale): number[] {
  const { min, max } = RANGE[scale];
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

export const isOnScale = (scale: Scale, v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= RANGE[scale].min && v <= RANGE[scale].max;

export const npsGroup = (v: number): 'detractor' | 'passive' | 'promoter' => (v >= PROMOTER_FROM ? 'promoter' : v >= PASSIVE_FROM ? 'passive' : 'detractor');

/** How many picked each value, in scale order. */
export function tallyScale(scale: Scale, values: number[]): number[] {
  const counts = scaleValues(scale).map(() => 0);
  for (const v of values) if (isOnScale(scale, v)) counts[v - RANGE[scale].min]! += 1;
  return counts;
}

export type ScaleStats = {
  voters: number;
  /** one decimal; null when nobody voted */
  average: number | null;
  /** the value given most often; null on a tie or with no votes */
  top: number | null;
  /** 0-10 only: promoters minus detractors, in % of voters, rounded */
  nps: { score: number; promoters: number; passives: number; detractors: number } | null;
};

export function scaleStats(scale: Scale, counts: number[]): ScaleStats {
  const values = scaleValues(scale);
  const voters = counts.reduce((a, b) => a + b, 0);
  if (voters === 0) return { voters, average: null, top: null, nps: null };
  const sum = counts.reduce((acc, c, i) => acc + c * values[i]!, 0);
  const most = Math.max(...counts);
  const tops = values.filter((_, i) => counts[i] === most);
  let nps: ScaleStats['nps'] = null;
  if (scale === '0-10') {
    const g = { promoters: 0, passives: 0, detractors: 0 };
    counts.forEach((c, i) => {
      const k = npsGroup(values[i]!);
      g[k === 'promoter' ? 'promoters' : k === 'passive' ? 'passives' : 'detractors'] += c;
    });
    nps = { score: Math.round(((g.promoters - g.detractors) / voters) * 100), ...g };
  }
  return { voters, average: Math.round((sum / voters) * 10) / 10, top: tops.length === 1 ? tops[0]! : null, nps };
}
