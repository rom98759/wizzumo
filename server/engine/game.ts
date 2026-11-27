import { randomUUID } from 'node:crypto';
import type { Answer, ContentSlide, Question, Quiz } from '../../shared/quiz.ts';
import type { Phase } from '../../shared/protocol.ts';
import { LIMITS } from '../../shared/validation.ts';
import { accuracy, answeredElapsedMs, isScored, points } from '../../shared/scoring.ts';
import type { Clock } from './clock.ts';
import { sanitizeAvatar, sanitizeColor, sanitizeName } from './names.ts';
import { MAX_TEAMS, TEAM_PRESETS, type Team } from './teams.ts';

export type { Phase };
export type ChangeScope = 'all' | 'hosts' | { players: string[] };
export type JoinError = 'started' | 'full' | 'name';
export type AnswerError = 'phase' | 'stale' | 'duplicate' | 'shape' | 'unknown';
export type TeamError = 'phase' | 'name' | 'limit';
export type GameMode = 'solo' | 'teams';

export type GameOptions = {
  code: string;
  quiz: Quiz;
  clock: Clock;
  onChange: (scope: ChangeScope) => void;
  graceMs?: number;
  maxPlayers?: number;
  random?: () => number;
};

export type AnswerableQuestion = Exclude<Question, ContentSlide>;

export type PlayerState = {
  id: string;
  token: string;
  name: string;
  avatar: string;
  color: string;
  teamId: string | null;
  score: number;
  streak: number;
  bestStreak: number;
  missStreak: number;
  connected: boolean;
  graceTimer: unknown;
  rank: number;
  prevRank: number;
  /** elapsed ms of each scored correct answer, for the "fastest" award */
  correctTimesMs: number[];
  /** polls where the player voted like the majority, for the "pollKing" award */
  pollMajorityVotes: number;
};

export type PlayerSnapshot = Pick<
  PlayerState,
  'id' | 'name' | 'avatar' | 'color' | 'teamId' | 'score' | 'streak' | 'connected' | 'rank'
>;

export type OpenQuestion = {
  index: number;
  question: AnswerableQuestion;
  /** displayToOriginal[displayIndex] = original index; null when nothing is reordered */
  displayToOriginal: number[] | null;
  openedAt: number;
};

export type AnswerRecord = { display: Answer; original: Answer; receivedAt: number; elapsedMs: number };
export type QuestionResult = { answered: boolean; accuracy: number; points: number; elapsedMs: number | null };

const DEFAULT_GRACE_MS = 25_000;
const DEFAULT_MAX_PLAYERS = 500;

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export class Game {
  readonly code: string;
  readonly quiz: Quiz;
  protected readonly clock: Clock;
  protected readonly onChange: (scope: ChangeScope) => void;
  protected readonly graceMs: number;
  protected readonly maxPlayers: number;
  protected readonly random: () => number;

  protected _phase: Phase = 'lobby';
  protected index = -1;
  protected questions: Question[];
  protected shuffleQuestions: boolean;
  protected readonly players = new Map<string, PlayerState>();
  protected open: OpenQuestion | null = null;
  protected readonly answers = new Map<string, AnswerRecord>();
  protected results = new Map<string, QuestionResult>();
  protected _mode: GameMode = 'solo';
  protected readonly teams = new Map<string, Team>();

  private timer: unknown = null;
  private timerFn: (() => void) | null = null;
  private deadline = 0;
  private pausedRemaining: number | null = null;
  private disposed = false;

  constructor(opts: GameOptions) {
    this.code = opts.code;
    this.quiz = opts.quiz;
    this.clock = opts.clock;
    this.onChange = opts.onChange;
    this.graceMs = opts.graceMs ?? DEFAULT_GRACE_MS;
    this.maxPlayers = opts.maxPlayers ?? DEFAULT_MAX_PLAYERS;
    this.random = opts.random ?? Math.random;
    this.questions = opts.quiz.questions;
    this.shuffleQuestions = opts.quiz.shuffleQuestions;
  }

  get phase(): Phase {
    return this._phase;
  }

  get questionIndex(): number {
    return this.index;
  }

  get questionCount(): number {
    return this.questions.length;
  }

  get paused(): boolean {
    return this.pausedRemaining !== null;
  }

  get shuffleQuestionsEnabled(): boolean {
    return this.shuffleQuestions;
  }

  currentQuestion(): Question | null {
    if (this._phase === 'lobby' || this._phase === 'podium') return null;
    return this.questions[this.index] ?? null;
  }

  nextQuestion(): Question | null {
    return this.questions[this.index + 1] ?? null;
  }

  displayOrder(): number[] | null {
    return this.open?.displayToOriginal ?? null;
  }

  remainingMs(): number {
    if (this.pausedRemaining !== null) return this.pausedRemaining;
    if (this.timer === null) return 0;
    return Math.max(0, this.deadline - this.clock.now());
  }

  getPlayer(id: string): PlayerSnapshot | null {
    const p = this.players.get(id);
    if (!p) return null;
    const { name, avatar, color, teamId, score, streak, connected, rank } = p;
    return { id, name, avatar, color, teamId, score, streak, connected, rank };
  }

  hasAnswered(playerId: string): boolean {
    return this.answers.has(playerId);
  }

  setShuffleQuestions(on: boolean): void {
    if (this._phase !== 'lobby') return;
    this.shuffleQuestions = on;
    this.onChange('hosts');
  }

  // ---- players ----

  addPlayer(input: { name: string; avatar: string; color: string }):
    | { ok: true; playerId: string; token: string }
    | { ok: false; error: JoinError } {
    if (this._phase !== 'lobby') return { ok: false, error: 'started' };
    if (this.players.size >= this.maxPlayers) return { ok: false, error: 'full' };
    const name = sanitizeName(input.name, [...this.players.values()].map((p) => p.name));
    if (!name) return { ok: false, error: 'name' };

    const player: PlayerState = {
      id: randomUUID(),
      token: randomUUID(),
      name,
      avatar: sanitizeAvatar(input.avatar),
      color: sanitizeColor(input.color),
      teamId: null,
      score: 0,
      streak: 0,
      bestStreak: 0,
      missStreak: 0,
      connected: true,
      graceTimer: null,
      rank: this.players.size + 1,
      prevRank: 0,
      correctTimesMs: [],
      pollMajorityVotes: 0,
    };
    this.players.set(player.id, player);
    this.onChange('all');
    return { ok: true, playerId: player.id, token: player.token };
  }

  reconnectPlayer(playerId: string, token: string): boolean {
    const p = this.players.get(playerId);
    if (!p || p.token !== token) return false;
    if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
    p.graceTimer = null;
    p.connected = true;
    this.onChange('hosts');
    return true;
  }

  disconnectPlayer(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p || !p.connected) return;
    p.connected = false;
    p.graceTimer = this.clock.setTimeout(() => this.removePlayer(playerId), this.graceMs);
    this.onChange('hosts');
    this.maybeAutoReveal();
  }

  kick(playerId: string): boolean {
    return this.removePlayer(playerId);
  }

  protected removePlayer(playerId: string): boolean {
    const p = this.players.get(playerId);
    if (!p) return false;
    if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
    this.players.delete(playerId);
    this.answers.delete(playerId);
    this.onPlayerRemoved(p);
    this.onChange('all');
    this.maybeAutoReveal();
    return true;
  }

  /** Extension point for team bookkeeping. */
  protected onPlayerRemoved(_p: PlayerState): void {}

  // ---- teams ----

  get mode(): GameMode {
    return this._mode;
  }

  setMode(mode: GameMode): void {
    if (this._phase !== 'lobby') return;
    this._mode = mode;
    this.onChange('all');
  }

  teamList(): Team[] {
    return [...this.teams.values()];
  }

  teamMembers(teamId: string): string[] {
    return [...this.players.values()].filter((p) => p.teamId === teamId).map((p) => p.id);
  }

  createTeam(name: string, color: string, byPlayerId?: string): { ok: true; teamId: string } | { ok: false; error: TeamError } {
    if (this._phase !== 'lobby') return { ok: false, error: 'phase' };
    if (this.teams.size >= MAX_TEAMS) return { ok: false, error: 'limit' };
    const clean = sanitizeName(name, this.teamList().map((t) => t.name));
    if (!clean) return { ok: false, error: 'name' };
    const team: Team = { id: randomUUID(), name: clean, color: sanitizeColor(color) };
    this.teams.set(team.id, team);
    const creator = byPlayerId ? this.players.get(byPlayerId) : undefined;
    if (creator) creator.teamId = team.id;
    this.onChange('all');
    return { ok: true, teamId: team.id };
  }

  joinTeam(playerId: string, teamId: string): boolean {
    const p = this.players.get(playerId);
    if (this._phase !== 'lobby' || !p || !this.teams.has(teamId)) return false;
    p.teamId = teamId;
    this.onChange('all');
    return true;
  }

  deleteTeam(teamId: string): void {
    if (this._phase !== 'lobby' || !this.teams.delete(teamId)) return;
    for (const p of this.players.values()) if (p.teamId === teamId) p.teamId = null;
    this.onChange('all');
  }

  /** Creates missing teams (presets) and deals every player out evenly in random order. */
  shuffleTeams(count?: number): void {
    if (this._phase !== 'lobby') return;
    const target = Math.min(MAX_TEAMS, Math.max(count ?? 2, this.teams.size, 1));
    this.ensureTeams(target);
    const teams = this.teamList();
    shuffle([...this.players.values()], this.random).forEach((p, i) => {
      p.teamId = (teams[i % teams.length] as Team).id;
    });
    this.onChange('all');
  }

  private ensureTeams(count: number): void {
    const usedNames = new Set(this.teamList().map((t) => t.name));
    for (const preset of TEAM_PRESETS) {
      if (this.teams.size >= count) break;
      if (usedNames.has(preset.name)) continue;
      const id = randomUUID();
      this.teams.set(id, { id, ...preset });
    }
  }

  private placeUnassignedPlayers(): void {
    if (this.teams.size === 0) {
      this.shuffleTeams(2);
      return;
    }
    const sizes = new Map(this.teamList().map((t) => [t.id, this.teamMembers(t.id).length]));
    for (const p of this.players.values()) {
      if (p.teamId && this.teams.has(p.teamId)) continue;
      const [smallest] = [...sizes.entries()].sort((a, b) => a[1] - b[1])[0] as [string, number];
      p.teamId = smallest;
      sizes.set(smallest, (sizes.get(smallest) ?? 0) + 1);
    }
  }

  // ---- flow ----

  /** Single "continue" action; `expected` makes repeated clicks harmless. */
  next(expected?: Phase): boolean {
    if (this.disposed) return false;
    if (expected !== undefined && expected !== this._phase) return false;
    switch (this._phase) {
      case 'lobby':
        if (this.questions.length === 0) return false;
        this.beforeStart();
        this.goTo(0);
        return true;
      case 'reading':
        this.openAnswers();
        return true;
      case 'answering':
        this.reveal();
        return true;
      case 'reveal': {
        const q = this.questions[this.index];
        const isLast = this.index >= this.questions.length - 1;
        if (q && isScored(q) && !isLast) this.enter('leaderboard');
        else this.goTo(this.index + 1);
        return true;
      }
      case 'leaderboard':
      case 'content':
        this.goTo(this.index + 1);
        return true;
      case 'podium':
        return false;
    }
  }

  pause(): boolean {
    if ((this._phase !== 'reading' && this._phase !== 'answering') || this.paused || this.timer === null) return false;
    this.pausedRemaining = this.remainingMs();
    this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.onChange('all');
    return true;
  }

  resume(): boolean {
    if (this.pausedRemaining === null || !this.timerFn) return false;
    const remaining = this.pausedRemaining;
    this.pausedRemaining = null;
    this.startTimer(remaining, this.timerFn);
    this.onChange('all');
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
    for (const p of this.players.values()) {
      if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
      p.graceTimer = null;
    }
  }

  protected beforeStart(): void {
    if (this.shuffleQuestions) this.questions = shuffle(this.questions, this.random);
    if (this._mode === 'teams') this.placeUnassignedPlayers();
  }

  private goTo(i: number): void {
    this.index = i;
    this.answers.clear();
    this.open = null;
    const q = this.questions[i];
    if (!q) {
      this.beforePodium();
      this.enter('podium');
      return;
    }
    if (q.type === 'content') {
      this.enter('content');
    } else if (q.readTime > 0) {
      this.enter('reading', { ms: q.readTime * 1000, fn: () => this.openAnswers() });
    } else {
      this.openAnswers();
    }
  }

  /** Extension point for end-of-game computations (awards). */
  protected beforePodium(): void {}

  private openAnswers(): void {
    const q = this.questions[this.index];
    if (!q || q.type === 'content') return;
    let displayToOriginal: number[] | null = null;
    if (q.type === 'quiz' && q.shuffleAnswers) {
      displayToOriginal = shuffle(q.options.map((_, i) => i), this.random);
    } else if (q.type === 'order') {
      const identity = q.items.map((_, i) => i);
      displayToOriginal = shuffle(identity, this.random);
      // an already-sorted list would give the answer away
      if (identity.length > 1 && displayToOriginal.every((v, i) => v === i)) {
        displayToOriginal = [...identity.slice(1), 0];
      }
    }
    this.open = { index: this.index, question: q, displayToOriginal, openedAt: this.clock.now() };
    this.enter('answering', { ms: q.timeLimit * 1000, fn: () => this.reveal() });
  }

  private reveal(): void {
    if (this._phase !== 'answering' || !this.open) return;
    this.scoreOpenQuestion(this.open);
    this.enter('reveal');
  }

  protected scoreOpenQuestion(open: OpenQuestion): void {
    const q = open.question;
    const results = new Map<string, QuestionResult>();
    const scored = isScored(q);
    for (const p of this.players.values()) {
      const rec = this.answers.get(p.id);
      if (!scored) {
        results.set(p.id, { answered: !!rec, accuracy: 0, points: 0, elapsedMs: rec?.elapsedMs ?? null });
        continue;
      }
      const acc = rec ? accuracy(q, rec.original) : 0;
      const pts = rec
        ? points({ accuracy: acc, elapsedMs: rec.elapsedMs, timeLimitMs: q.timeLimit * 1000, multiplier: q.points })
        : 0;
      p.score += pts;
      if (acc > 0) {
        p.streak += 1;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        p.missStreak = 0;
        if (rec) p.correctTimesMs.push(rec.elapsedMs);
      } else {
        p.streak = 0;
        p.missStreak += 1;
      }
      results.set(p.id, { answered: !!rec, accuracy: acc, points: pts, elapsedMs: rec?.elapsedMs ?? null });
    }
    this.results = results;
    if (scored) this.updateRanks();
  }

  protected updateRanks(): void {
    const sorted = [...this.players.values()].sort((a, b) => b.score - a.score);
    sorted.forEach((p, i) => {
      p.prevRank = p.rank;
      p.rank = i + 1;
    });
  }

  private maybeAutoReveal(): void {
    if (this._phase !== 'answering' || this.paused) return;
    const connected = [...this.players.values()].filter((p) => p.connected);
    if (connected.length > 0 && connected.every((p) => this.answers.has(p.id))) this.reveal();
  }

  // ---- answers ----

  submitAnswer(
    playerId: string,
    questionIndex: number,
    answer: Answer,
    rttMs: number,
  ): { ok: true } | { ok: false; error: AnswerError } {
    if (!this.players.has(playerId)) return { ok: false, error: 'unknown' };
    if (questionIndex !== this.index) return { ok: false, error: 'stale' };
    if (this._phase !== 'answering' || !this.open || this.paused) return { ok: false, error: 'phase' };
    if (this.answers.has(playerId)) return { ok: false, error: 'duplicate' };
    const original = toOriginal(this.open, answer);
    if (!original) return { ok: false, error: 'shape' };

    const receivedAt = this.clock.now();
    this.answers.set(playerId, {
      display: answer,
      original,
      receivedAt,
      elapsedMs: answeredElapsedMs({ openedAt: this.open.openedAt, receivedAt, rttMs }),
    });
    this.onChange({ players: [playerId] });
    this.onChange('hosts');
    this.maybeAutoReveal();
    return { ok: true };
  }

  // ---- timers ----

  protected enter(phase: Phase, timer?: { ms: number; fn: () => void }): void {
    this.clearTimer();
    this._phase = phase;
    if (timer) this.startTimer(timer.ms, timer.fn);
    this.onChange('all');
  }

  private startTimer(ms: number, fn: () => void): void {
    this.clearTimer();
    this.timerFn = fn;
    this.deadline = this.clock.now() + ms;
    this.timer = this.clock.setTimeout(() => {
      this.timer = null;
      this.timerFn = null;
      fn();
    }, ms);
  }

  private clearTimer(): void {
    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.timerFn = null;
    this.pausedRemaining = null;
  }
}

function isIndexList(v: unknown, size: number): v is number[] {
  return Array.isArray(v) && v.every((i) => Number.isInteger(i) && i >= 0 && i < size) && new Set(v).size === v.length;
}

/** Checks an answer's shape against the open question and maps display indices to original ones. */
export function toOriginal(open: OpenQuestion, answer: Answer): Answer | null {
  const q = open.question;
  const map = (i: number) => (open.displayToOriginal ? (open.displayToOriginal[i] as number) : i);
  switch (q.type) {
    case 'quiz':
    case 'true_false':
    case 'poll': {
      if (!('choices' in answer)) return null;
      const size = q.type === 'true_false' ? 2 : q.options.length;
      const multi = q.type === 'quiz' ? q.correct.length > 1 : q.type === 'poll' ? q.allowMultiple : false;
      const { choices } = answer;
      if (!isIndexList(choices, size) || choices.length === 0) return null;
      if (!multi && choices.length !== 1) return null;
      return { choices: choices.map(map) };
    }
    case 'slider': {
      if (!('value' in answer) || typeof answer.value !== 'number' || !Number.isFinite(answer.value)) return null;
      if (answer.value < q.min || answer.value > q.max) return null;
      return { value: answer.value };
    }
    case 'open': {
      if (!('text' in answer) || typeof answer.text !== 'string') return null;
      const text = answer.text.trim();
      if (text.length === 0 || text.length > LIMITS.openAnswer) return null;
      return { text };
    }
    case 'order': {
      if (!('order' in answer) || !isIndexList(answer.order, q.items.length)) return null;
      if (answer.order.length !== q.items.length) return null;
      return { order: answer.order.map(map) };
    }
  }
}
