import type { ContentSlide, Question, Quiz } from '../../shared/quiz.ts';
import type {
  Admission,
  Award,
  Fact,
  GameMode,
  HostView,
  MyResult,
  MusicState,
  GameResults,
  RosterEntry,
  Phase,
  PlayerEntry,
  PlayerView,
  PollReveal,
  Progress,
  PublicQuestion,
  Reveal,
  TeamEntry,
} from '../../shared/protocol.ts';
import { LIMITS } from '../../shared/validation.ts';
import { accuracy, answerKey, isOpinion } from '../../shared/scoring.ts';
import type { AnswerRecord, OpenQuestion, QuestionResult } from './game.ts';
import { playerLine } from './lines.ts';
import { groupWords } from '../../shared/cloud.ts';
import { tallyScale } from '../../shared/scale.ts';
import { shownAnswer } from './results.ts';
import { pinDistance } from '../../shared/pin.ts';
import { rankIdeas, votableIdeas, type Idea } from '../../shared/brainstorm.ts';

const LEADERBOARD_TOP = 5;
const PODIUM_TOP = 3;

/** Read-only state a view is built from; entry lists are memoized by the game between changes. */
export type ViewSource = {
  /** requests to join shown on the TV: empty while a remote handles them */
  requests: Admission['requests'];
  code: string;
  quiz: Quiz;
  mode: GameMode;
  shuffleQuestions: boolean;
  muted: boolean;
  reactions: boolean;
  music: MusicState;
  showLeaderboard: boolean;
  /** brainstorm: the ranking names the authors of the ideas */
  showAuthors: boolean;
  /** brainstorm: round, ideas so far and votes (empty for any other question) */
  brainstorm: { stage: 'ideas' | 'vote'; ideas: Idea[]; votes: Map<string, number[]> };
  paused: boolean;
  phase: Phase;
  index: number;
  questions: Question[];
  display: number[] | null;
  open: OpenQuestion | null;
  answers: Map<string, AnswerRecord>;
  results: Map<string, QuestionResult>;
  facts: Fact[];
  awards: Award[];
  remainingMs: number;
  totalMs: number;
  autoAdvance: number;
  autoNext: { remainingMs: number; totalMs: number } | null;
  connectedCount: number;
  entries(): PlayerEntry[];
  entry(id: string): PlayerEntry | undefined;
  /** the animator replaced this player's avatar, so they can no longer change it */
  avatarLocked(id: string): boolean;
  teamEntries(): TeamEntry[];
  reveal(): Reveal | PollReveal | null;
  /** null while the podium itself is shown */
  gameResults(): GameResults | null;
  /** scored questions played so far */
  graded: number;
};

export function publicQuestion(q: Exclude<Question, ContentSlide>, display: number[] | null, live?: { stage: 'ideas' | 'vote'; ideas: { id: number; text: string }[] }): PublicQuestion {
  const inDisplayOrder = <T>(items: T[]) => (display ? display.map((i) => items[i] as T) : items.slice());
  const base = { question: q.question, media: q.media };
  switch (q.type) {
    case 'quiz':
      return { type: 'quiz', ...base, options: inDisplayOrder(q.options), multi: q.correct.length > 1 };
    case 'true_false':
      return { type: 'true_false', ...base };
    case 'poll':
      return { type: 'poll', ...base, options: q.options.slice(), multi: q.allowMultiple };
    case 'slider':
      return { type: 'slider', ...base, min: q.min, max: q.max, step: q.step, unit: q.unit };
    case 'open':
      return { type: 'open', ...base, maxLength: LIMITS.openAnswer };
    case 'order':
      return { type: 'order', ...base, items: inDisplayOrder(q.items) };
    case 'word_cloud':
      return { type: 'word_cloud', ...base, maxWords: q.maxWords, maxLength: LIMITS.cloudWord };
    case 'scale':
      return { type: 'scale', ...base, scale: q.scale, low: q.low, high: q.high };
    case 'pin':
      return { type: 'pin', ...base, board: q.board, opinion: q.opinion === true };
    case 'brainstorm':
      return {
        type: 'brainstorm',
        ...base,
        stage: live?.stage ?? 'ideas',
        maxIdeas: q.maxIdeas,
        maxLength: LIMITS.idea,
        votes: q.votes,
        ideas: (live?.ideas ?? []).map((i) => ({ id: i.id, text: i.text })),
      };
  }
}

/** Host-side preview of what comes next; order items are sorted so the solution never shows. */
function preview(q: Question | undefined): PublicQuestion | ContentSlide | null {
  if (!q) return null;
  if (q.type === 'content') return q;
  if (q.type === 'order') {
    const sorted = q.items.map((_, i) => i).sort((a, b) => (q.items[a] as string).localeCompare(q.items[b] as string));
    return publicQuestion(q, sorted);
  }
  return publicQuestion(q, null);
}

function toDisplay(display: number[] | null, original: number): number {
  return display ? display.indexOf(original) : original;
}

function choiceTally(size: number, answers: Map<string, AnswerRecord>) {
  const counts = new Array<number>(size).fill(0);
  const pickedBy: string[][] = Array.from({ length: size }, () => []);
  for (const [playerId, rec] of answers) {
    if (!('choices' in rec.display)) continue;
    for (const c of rec.display.choices) {
      counts[c] = (counts[c] ?? 0) + 1;
      pickedBy[c]?.push(playerId);
    }
  }
  return { counts, pickedBy };
}

export function computeReveal(s: Pick<ViewSource, 'open' | 'answers' | 'results' | 'brainstorm' | 'showAuthors'>): Reveal | PollReveal | null {
  const open = s.open;
  if (!open) return null;
  const q = open.question;
  const display = open.displayToOriginal;
  switch (q.type) {
    case 'quiz':
    case 'true_false': {
      const size = q.type === 'quiz' ? q.options.length : 2;
      const correct = (q.type === 'quiz' ? q.correct : [q.correct]).map((i) => toDisplay(display, i)).sort((a, b) => a - b);
      return { kind: 'choice', correct, ...choiceTally(size, s.answers) };
    }
    case 'poll':
      return { kind: 'poll', ...choiceTally(q.options.length, s.answers) };
    case 'slider': {
      const values: { playerId: string; value: number }[] = [];
      for (const [playerId, rec] of s.answers) if ('value' in rec.original) values.push({ playerId, value: rec.original.value });
      return { kind: 'slider', correct: q.correct, margin: q.margin, values };
    }
    case 'open': {
      const groups = new Map<string, { text: string; count: number; correct: boolean }>();
      for (const rec of s.answers.values()) {
        if (!('text' in rec.original)) continue;
        const key = answerKey(rec.original.text);
        const g = groups.get(key);
        if (g) g.count += 1;
        else groups.set(key, { text: rec.original.text, count: 1, correct: accuracy(q, rec.original) > 0 });
      }
      const answers = [...groups.values()].sort((a, b) => b.count - a.count);
      return { kind: 'open', accepted: q.accepted.slice(), answers };
    }
    case 'order': {
      let perfectCount = 0;
      for (const r of s.results.values()) if (r.accuracy === 1) perfectCount += 1;
      return { kind: 'order', correctOrder: q.items.map((_, orig) => toDisplay(display, orig)), perfectCount };
    }
    case 'word_cloud':
      return { kind: 'cloud', words: groupWords([...s.answers.values()].map((rec) => ('words' in rec.original ? rec.original.words : []))) };
    case 'scale':
      return { kind: 'scale', counts: tallyScale(q.scale, [...s.answers.values()].flatMap((rec) => ('value' in rec.original ? [rec.original.value] : []))) };
    case 'brainstorm':
      return { kind: 'brainstorm', ideas: rankIdeas(s.brainstorm.ideas, s.brainstorm.votes).map((i) => ({ id: i.id, text: i.text, votes: i.votes, authors: s.showAuthors ? i.authors : [] })) };
    case 'pin': {
      const pins: { playerId: string; x: number; y: number; distance: number }[] = [];
      for (const [playerId, rec] of s.answers) {
        if ('x' in rec.original) pins.push({ playerId, x: rec.original.x, y: rec.original.y, distance: q.opinion ? 0 : pinDistance(q.board, rec.original, q.target).value });
      }
      if (q.opinion) return { kind: 'pin', target: null, radius: 0, unit: q.board.kind === 'map' ? 'km' : '%', label: '', pins };
      pins.sort((a, b) => b.distance - a.distance);
      return { kind: 'pin', target: q.target, radius: q.radius, unit: q.board.kind === 'map' ? 'km' : '%', label: q.label, pins };
    }
  }
}

function playerReveal(full: Reveal | PollReveal | null, playerId: string): Reveal | null {
  if (!full || full.kind === 'poll') return null;
  if (full.kind === 'choice') return { ...full, pickedBy: full.pickedBy.map(() => []) };
  if (full.kind === 'slider') return { ...full, values: full.values.filter((v) => v.playerId === playerId) };
  if (full.kind === 'pin') return { ...full, pins: full.pins.filter((p) => p.playerId === playerId) };
  return full;
}

function progress(s: ViewSource): Progress {
  return { index: s.index, total: s.questions.length };
}

/** The question currently on screen, with its display order. */
function currentPublic(s: ViewSource): PublicQuestion | null {
  const q = s.questions[s.index];
  if (!q || q.type === 'content') return null;
  return publicQuestion(q, s.display, { stage: s.brainstorm.stage, ideas: s.brainstorm.ideas });
}

/** A phone sees the ideas only for the vote round, and never its own. */
function forPlayer(question: PublicQuestion | null, playerId: string, s: ViewSource): PublicQuestion | null {
  if (question?.type !== 'brainstorm') return question;
  if (question.stage !== 'vote') return { ...question, ideas: [] };
  const mine = new Set(votableIdeas(s.brainstorm.ideas, playerId).map((i) => i.id));
  return { ...question, ideas: question.ideas.filter((i) => mine.has(i.id)) };
}

export function buildHostView(s: ViewSource): HostView {
  const common = {
    code: s.code,
    quizTitle: s.quiz.title,
    theme: s.quiz.theme,
    dark: s.quiz.dark,
    mode: s.mode,
    shuffleQuestions: s.shuffleQuestions,
    muted: s.muted,
    reactions: s.reactions,
    music: s.music,
    showLeaderboard: s.showLeaderboard,
    autoAdvance: s.autoAdvance,
    autoNext: s.autoNext,
    authors: s.showAuthors,
    paused: s.paused,
    requests: s.requests,
    players: s.entries(),
    teams: s.mode === 'teams' ? s.teamEntries() : [],
    nextQuestion: s.phase === 'podium' ? null : preview(s.questions[s.index + 1]),
  };
  const question = currentPublic(s);
  switch (s.phase) {
    case 'lobby':
      return { ...common, phase: 'lobby' };
    case 'reading':
      return { ...common, phase: 'reading', progress: progress(s), question: question!, remainingMs: s.remainingMs, totalMs: s.totalMs };
    case 'answering':
      return {
        ...common,
        phase: 'answering',
        progress: progress(s),
        question: question!,
        remainingMs: s.remainingMs,
        totalMs: s.totalMs,
        answered: s.brainstorm.stage === 'vote' && question?.type === 'brainstorm' ? s.brainstorm.votes.size : s.answers.size,
        total: s.connectedCount,
      };
    case 'reveal':
      return { ...common, phase: 'reveal', progress: progress(s), question: question!, reveal: s.reveal()!, facts: s.facts };
    case 'leaderboard':
      return { ...common, phase: 'leaderboard', progress: progress(s), facts: s.facts };
    case 'content':
      return { ...common, phase: 'content', progress: progress(s), slide: s.questions[s.index] as ContentSlide };
    case 'podium':
      return { ...common, phase: 'podium', awards: s.awards, graded: s.graded, results: s.gameResults() };
  }
}

export function buildPlayerView(s: ViewSource, playerId: string): PlayerView | null {
  const me = s.entry(playerId);
  if (!me) return null;
  const common = { code: s.code, quizTitle: s.quiz.title, theme: s.quiz.theme, dark: s.quiz.dark, mode: s.mode, me, paused: s.paused, reactions: s.reactions };
  const question = forPlayer(currentPublic(s), playerId, s);
  const myTeam = () => (me.teamId ? (s.teamEntries().find((t) => t.id === me.teamId) ?? null) : null);
  switch (s.phase) {
    case 'lobby':
      return { ...common, phase: 'lobby', teams: s.mode === 'teams' ? s.teamEntries() : [], playerCount: s.entries().length, avatarLocked: s.avatarLocked(playerId) };
    case 'reading':
      return { ...common, phase: 'reading', progress: progress(s), question: question!, remainingMs: s.remainingMs, totalMs: s.totalMs };
    case 'answering':
      return {
        ...common,
        phase: 'answering',
        progress: progress(s),
        question: question!,
        remainingMs: s.remainingMs,
        totalMs: s.totalMs,
        answered: question?.type === 'brainstorm' && question.stage === 'vote' ? s.brainstorm.votes.has(playerId) : s.answers.has(playerId),
      };
    case 'reveal': {
      const r = s.results.get(playerId);
      const result: MyResult = {
        answered: r?.answered ?? false,
        accuracy: r?.accuracy ?? 0,
        points: r?.points ?? 0,
        streak: me.streak,
        score: me.score,
        rank: me.rank,
        line: question && !isOpinion(question) ? myLine(s, playerId) : null,
      };
      const reveal = playerReveal(s.reveal(), playerId);
      return { ...common, phase: 'reveal', progress: progress(s), question: question!, result, reveal };
    }
    case 'leaderboard':
      return { ...common, phase: 'leaderboard', progress: progress(s), top: s.entries().slice(0, LEADERBOARD_TOP), myTeam: myTeam() };
    case 'content':
      return { ...common, phase: 'content', progress: progress(s), slide: s.questions[s.index] as ContentSlide };
    case 'podium':
      return {
        ...common,
        phase: 'podium',
        top: s.entries().slice(0, PODIUM_TOP),
        myAwards: s.awards.filter((a) => a.playerId === playerId),
        teams: s.mode === 'teams' ? s.teamEntries() : [],
      };
  }
}

function myLine(s: ViewSource, playerId: string) {
  const players = s.entries().map((p) => {
    const r = s.results.get(p.id);
    return { id: p.id, name: p.name, connected: p.connected, answered: r?.answered ?? false, accuracy: r?.accuracy ?? 0, elapsedMs: r?.elapsedMs ?? null };
  });
  return playerLine(playerId, { players });
}

/** Who answered what so far, judged right or wrong as they come in (fastest first, then who is still thinking). */
export function liveRoster(s: ViewSource): RosterEntry[] | null {
  const open = s.open;
  if (!open) return null;
  const q = open.question;
  const answered: RosterEntry[] = [];
  const waiting: RosterEntry[] = [];
  for (const p of s.entries()) {
    const rec = s.answers.get(p.id);
    const base = { id: p.id, name: p.name, avatar: p.avatar };
    // in a brainstorm's vote round, "answered" means voted (the ideas are already in)
    const done = q.type === 'brainstorm' && s.brainstorm.stage === 'vote' ? s.brainstorm.votes.has(p.id) : !!rec;
    if (!done) {
      if (p.connected) waiting.push({ ...base, status: 'waiting', elapsedMs: null, answer: null });
      continue;
    }
    const acc = isOpinion(q) || !rec ? null : accuracy(q, rec.original);
    const status = acc === null ? 'voted' : acc >= 1 ? 'right' : acc > 0 ? 'partial' : 'wrong';
    answered.push({ ...base, status, elapsedMs: rec?.elapsedMs ?? null, answer: rec ? shownAnswer(q, rec.original) : null });
  }
  answered.sort((a, b) => (a.elapsedMs ?? 0) - (b.elapsedMs ?? 0));
  return [...answered, ...waiting];
}
