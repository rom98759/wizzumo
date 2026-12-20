/**
 * Text that must fit a fixed screen (TV, phone, editor slide) gets smaller as it gets longer:
 * level 0 is the design size, each level one step down the type scale. Limits are in characters.
 */
export const FIT = {
  tvQuestion: [60, 110, 160],
  tvAnswers: [28, 50, 80],
  phoneQuestion: [90, 150],
  phoneAnswers: [30, 60],
  number: [5, 7, 9],
  resultsQuestion: [45, 90, 140],
  resultsAnswer: [20, 40, 80],
  podiumName: [10, 14, 17],
} as const;

export function fitLevel(text: string | number, limits: readonly number[]): number {
  const length = typeof text === 'number' ? text : [...text].length;
  const i = limits.findIndex((max) => length <= max);
  return i === -1 ? limits.length : i;
}

export const longest = (texts: readonly string[]): number => Math.max(0, ...texts.map((x) => [...x].length));

/** Above 4 tiles the answers take three rows on the TV: the question gets one step smaller to keep its room. */
export const questionFit = (question: string, tiles: number): number =>
  Math.min(FIT.tvQuestion.length, fitLevel(question, FIT.tvQuestion) + (tiles > 4 ? 1 : 0));
