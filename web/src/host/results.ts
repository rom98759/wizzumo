import type { AnswerShown, ResultsAnswer, ResultsTarget } from '../../../shared/protocol.ts';

/** What the TV shows on the podium, read from the view. */
export const resultsShown = (results: { focus: { question: number } | null } | null): ResultsTarget =>
  results === null ? 'podium' : results.focus ? results.focus.question : 'grid';

/** One step forward (+1) or back (-1) through grid → question 1 … question N → grid. */
export function stepResults(shown: ResultsTarget, dir: 1 | -1, count: number): ResultsTarget | null {
  if (count === 0) return null;
  if (shown === 'podium') return dir === 1 ? 'grid' : null;
  if (shown === 'grid') return dir === 1 ? 0 : 'podium';
  const next = shown + dir;
  return next < 0 || next >= count ? 'grid' : next;
}

export function resultsKey(key: string, shown: ResultsTarget, count: number): ResultsTarget | null {
  if (key === ' ' || key === 'Enter' || key === 'ArrowRight') return stepResults(shown, 1, count);
  if (key === 'ArrowLeft') return shown === 'podium' || count === 0 ? null : stepResults(shown, -1, count);
  if (key === 'Escape') return shown === 'podium' ? null : typeof shown === 'number' ? 'grid' : 'podium';
  return null;
}

/** An answer as one line of text. */
export function shownText(a: AnswerShown, fmt: (n: number) => string): string {
  switch (a.kind) {
    case 'choice':
      return a.labels.join(' · ');
    case 'value':
      return a.unit ? `${fmt(a.value)} ${a.unit}` : fmt(a.value);
    case 'text':
      return `« ${a.text} »`;
    case 'order':
      return a.labels.join(' → ');
  }
}

export type AnswerGroup = { text: string | null; cell: ResultsAnswer['cell']; names: string[] };
const CELL_ORDER = { right: 0, partial: 1, wrong: 2, none: 3 } as const;

/** Same answers together (null = no answer), right ones first, then the most given. */
export function groupAnswers(answers: ResultsAnswer[], fmt: (n: number) => string): AnswerGroup[] {
  const groups = new Map<string, AnswerGroup>();
  for (const a of answers) {
    const text = a.answer ? shownText(a.answer, fmt) : null;
    const key = `${a.cell}|${text ?? ''}`;
    const g = groups.get(key) ?? { text, cell: a.cell, names: [] };
    g.names.push(a.name);
    groups.set(key, g);
  }
  return [...groups.values()].sort((x, y) => CELL_ORDER[x.cell] - CELL_ORDER[y.cell] || y.names.length - x.names.length);
}
