import type { AnswerShown, ArchivedResults, GameResults, OpinionShown, ResultCell, ResultsAnswer, ResultsTitle } from '../../shared/protocol.ts';
import { groupWords } from '../../shared/cloud.ts';
import { tallyScale } from '../../shared/scale.ts';
import { pinDistance } from '../../shared/pin.ts';
import { TRUE_FALSE_OPTIONS, type Answer } from '../../shared/quiz.ts';
import type { RankedIdea } from '../../shared/brainstorm.ts';
import type { AnswerableQuestion } from './game.ts';

/** One question as it was played: `n` is its number among the scored questions (null for an opinion question), answers keep the quiz's own order. */
export type QuestionLog = {
  n: number | null;
  question: AnswerableQuestion;
  answers: { playerId: string; answer: Answer; accuracy: number; points: number; elapsedMs: number }[];
  /** a brainstorm: its ideas ranked by votes */
  ideas?: RankedIdea[];
};
type Player = { id: string; name: string; avatar: string; rank: number; score: number };

const FASTEST_MIN_RIGHT = 2;
const STREAK_MIN = 3;

const cellOf = (accuracy: number): ResultCell => (accuracy >= 1 ? 'right' : accuracy > 0 ? 'partial' : 'wrong');

function labels(q: AnswerableQuestion, indexes: number[]): string[] {
  const options: readonly string[] = q.type === 'true_false' ? TRUE_FALSE_OPTIONS : 'options' in q ? q.options : q.type === 'order' ? q.items : [];
  return indexes.map((i) => options[i] ?? '?');
}

export function shownAnswer(q: AnswerableQuestion, a: Answer): AnswerShown {
  if ('ideas' in a) return { kind: 'text', text: a.ideas.join(', ') };
  if ('votes' in a) return { kind: 'text', text: '' };
  if ('x' in a) {
    if (q.type === 'pin' && q.opinion) return { kind: 'text', text: '' };
    const d = q.type === 'pin' ? pinDistance(q.board, a, q.target) : { value: 0, unit: '' };
    return { kind: 'value', value: d.value, unit: d.unit };
  }
  if ('choices' in a) return { kind: 'choice', labels: labels(q, a.choices) };
  if ('value' in a) return { kind: 'value', value: a.value, unit: q.type === 'slider' ? q.unit : '' };
  if ('text' in a) return { kind: 'text', text: a.text.trim() };
  if ('words' in a) return { kind: 'text', text: a.words.join(', ') };
  return { kind: 'order', labels: labels(q, a.order) };
}

function opinionOf(entry: QuestionLog, who: Map<string, { name: string; avatar: string }> | null): OpinionShown | null {
  const { question: q, answers } = entry;
  const voters = answers.length;
  if (q.type === 'brainstorm') {
    const ideas = (entry.ideas ?? []).map((i) => ({ text: i.text, votes: i.votes, authors: who ? i.authors.flatMap((id) => (who.has(id) ? [who.get(id)!] : [])) : [] }));
    return { kind: 'brainstorm', ideas, voters };
  }
  if (q.type === 'poll') {
    const counts = q.options.map(() => 0);
    for (const a of answers) if ('choices' in a.answer) for (const c of a.answer.choices) if (c in counts) counts[c]! += 1;
    return { kind: 'poll', options: q.options.slice(), counts, voters };
  }
  if (q.type === 'scale') return { kind: 'scale', scale: q.scale, low: q.low, high: q.high, counts: tallyScale(q.scale, answers.flatMap((a) => ('value' in a.answer ? [a.answer.value] : []))), voters };
  if (q.type === 'pin' && q.opinion) return { kind: 'pin', board: q.board, pins: answers.flatMap((a) => ('x' in a.answer ? [{ x: a.answer.x, y: a.answer.y }] : [])), voters };
  if (q.type === 'word_cloud') return { kind: 'cloud', words: groupWords(answers.map((a) => ('words' in a.answer ? a.answer.words : []))), voters };
  return null;
}

function correctAnswer(q: AnswerableQuestion): AnswerShown | null {
  switch (q.type) {
    case 'quiz':
      return { kind: 'choice', labels: labels(q, q.correct) };
    case 'true_false':
      return { kind: 'choice', labels: labels(q, [q.correct]) };
    case 'slider':
      return { kind: 'value', value: q.correct, unit: q.unit };
    case 'open':
      return { kind: 'text', text: q.accepted[0] ?? '' };
    case 'order':
      return { kind: 'order', labels: q.items.slice() };
    case 'pin':
      return q.opinion ? null : { kind: 'text', text: q.label };
    case 'poll':
    case 'word_cloud':
    case 'scale':
    case 'brainstorm':
      return null;
  }
}

const isOpinion = (q: QuestionLog) => q.n === null;

/** Results of a finished game, built from the questions as they were played. */
export function buildResults(log: QuestionLog[], players: Player[], focus: number | null, showAuthors = false): GameResults {
  const who = showAuthors ? new Map(players.map((p) => [p.id, { name: p.name, avatar: p.avatar }])) : null;
  const byRank = [...players].sort((a, b) => a.rank - b.rank);
  const total = byRank.length;
  const rows = byRank.map((p) => ({
    ...p,
    cells: log.map((q): ResultCell => {
      if (isOpinion(q)) return 'none';
      const a = q.answers.find((x) => x.playerId === p.id);
      return a ? cellOf(a.accuracy) : 'none';
    }),
  }));
  const questions = log.map((q) => ({
    n: q.n,
    type: q.question.type,
    title: q.question.question,
    media: q.question.media,
    right: q.answers.filter((a) => a.accuracy > 0).length,
    total,
    correct: correctAnswer(q.question),
    opinion: opinionOf(q, who),
  }));

  const focused = focus !== null ? log[focus] : undefined;
  const focusView: GameResults['focus'] = focused ? { question: focus!, answers: answersTo(focused, byRank) } : null;

  return { questions, players: rows.map(({ id, name, avatar, rank, score, cells }) => ({ id, name, avatar, rank, score, cells })), titles: titles(log, questions, rows), focus: focusView };
}

/** What every player answered to one question, in the quiz's own words: fastest first, then those who did not answer. */
function answersTo(q: QuestionLog, byRank: Player[]): ResultsAnswer[] {
  const answered: ResultsAnswer[] = [];
  const missing: ResultsAnswer[] = [];
  for (const p of byRank) {
    const a = q.answers.find((x) => x.playerId === p.id);
    const who = { id: p.id, name: p.name, avatar: p.avatar };
    if (a) answered.push({ ...who, answer: shownAnswer(q.question, a.answer), cell: isOpinion(q) ? 'none' : cellOf(a.accuracy), elapsedMs: a.elapsedMs, points: a.points });
    else missing.push({ ...who, answer: null, cell: 'none', elapsedMs: null, points: 0 });
  }
  answered.sort((x, y) => (x.elapsedMs ?? 0) - (y.elapsedMs ?? 0));
  return [...answered, ...missing];
}

/** The whole game for the history: the grid and every question's answers, so it can be read again once the room is gone. */
export function buildArchive(log: QuestionLog[], players: Player[], showAuthors = false): ArchivedResults {
  const { focus: _, ...grid } = buildResults(log, players, null, showAuthors);
  const byRank = [...players].sort((a, b) => a.rank - b.rank);
  return { ...grid, answers: log.map((q) => answersTo(q, byRank)) };
}

function titles(log: QuestionLog[], questions: GameResults['questions'], rows: (Player & { cells: ResultCell[] })[]): ResultsTitle[] {
  const out: ResultsTitle[] = [];
  if (questions.filter((q) => !q.opinion).length >= 2) {
    let hardest = -1;
    questions.forEach((q, i) => {
      if (q.opinion) return;
      if (hardest < 0 || q.right / q.total < questions[hardest]!.right / questions[hardest]!.total) hardest = i;
    });
    const h = questions[hardest];
    if (h && h.right < h.total) out.push({ kind: 'hardest', question: hardest, title: h.title, right: h.right, total: h.total });
  }
  let fastest: { p: Player; avgMs: number } | null = null;
  for (const p of rows) {
    const times = log.flatMap((q) => q.answers.filter((a) => a.playerId === p.id && a.accuracy > 0).map((a) => a.elapsedMs));
    if (times.length < FASTEST_MIN_RIGHT) continue;
    const avgMs = Math.round(times.reduce((x, y) => x + y, 0) / times.length);
    if (!fastest || avgMs < fastest.avgMs) fastest = { p, avgMs };
  }
  if (fastest) out.push({ kind: 'fastest', name: fastest.p.name, avatar: fastest.p.avatar, avgMs: fastest.avgMs });
  let streak: { p: Player; count: number } | null = null;
  for (const p of rows) {
    let run = 0;
    let best = 0;
    for (const [i, c] of p.cells.entries()) {
      if (questions[i]!.opinion) continue;
      // a question left unanswered is not a wrong answer: it breaks the run
      run = c === 'wrong' ? run + 1 : 0;
      best = Math.max(best, run);
    }
    if (best >= STREAK_MIN && (!streak || best > streak.count)) streak = { p, count: best };
  }
  if (streak) out.push({ kind: 'wrongStreak', name: streak.p.name, avatar: streak.p.avatar, count: streak.count });
  return out;
}
