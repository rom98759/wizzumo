import type { OpinionShown, ResultCell, ResultsAnswer, ResultsQuestion } from '../../../shared/protocol.ts';
import { scaleValues } from '../../../shared/scale.ts';
import { shownText } from '../host/results.ts';

/**
 * Players who gave the same answer, read back from the history. `label` is that answer (null: no answer, or one with
 * no text to show); `each` = a number, grouped by how close it was, every player showing their own value.
 */
export type AnswerGroup = { label: string | null; cell: ResultCell; each: boolean; people: ResultsAnswer[] };

const CELL_ORDER: Record<ResultCell, number> = { right: 0, partial: 1, wrong: 2, none: 3 };

/** Same answers together, right ones first, then the most given; nobody's answer is left out. */
export function answerGroups(answers: ResultsAnswer[], fmt: (n: number) => string): AnswerGroup[] {
  const groups = new Map<string, AnswerGroup>();
  for (const a of answers) {
    // one group per closeness for numbers: twelve different guesses at 206 would make twelve rows of one
    const each = a.answer?.kind === 'value';
    const blank = a.answer?.kind === 'text' && a.answer.text === '';
    const label = a.answer && !each && !blank ? shownText(a.answer, fmt) : null;
    const key = `${a.cell}|${each}|${label ?? ''}`;
    const g = groups.get(key) ?? { label, cell: a.cell, each, people: [] };
    g.people.push(a);
    groups.set(key, g);
  }
  return [...groups.values()].sort((x, y) => CELL_ORDER[x.cell] - CELL_ORDER[y.cell] || Number(x.label === null) - Number(y.label === null) || y.people.length - x.people.length);
}

/** Share of the players who found it (half-right counts), null for an opinion question. */
export const successRate = (q: ResultsQuestion): number | null => (q.opinion ? null : q.total > 0 ? q.right / q.total : 0);

export type Bar = { label: string; count: number };

/** An opinion question as bars, in the order its own screen shows them; null for a pin (drawn on its board). */
export function opinionBars(o: OpinionShown): Bar[] | null {
  switch (o.kind) {
    case 'poll':
      return o.options.map((label, i) => ({ label, count: o.counts[i] ?? 0 }));
    case 'scale': {
      const values = scaleValues(o.scale);
      return values.map((v, i) => {
        const word = i === 0 ? o.low : i === values.length - 1 ? o.high : '';
        return { label: word ? `${v} · ${word}` : String(v), count: o.counts[i] ?? 0 };
      });
    }
    case 'cloud':
      return [...o.words].sort((a, b) => b.count - a.count).map((w) => ({ label: w.text, count: w.count }));
    case 'brainstorm':
      return o.ideas.map((i) => ({ label: i.text, count: i.votes }));
    case 'pin':
      return null;
  }
}
