import { randomUUID } from 'node:crypto';
import type { Answer, ContentSlide, Question, Quiz } from '../../shared/quiz.ts';
import type { Admission, Award, Fact, GameMode, HostView, LateScore, Phase, RemoteView, PlayerEntry, PlayerView, PollReveal, Reveal, ResultsTarget, TeamEntry, GameResults, ArchivedResults } from '../../shared/protocol.ts';
import { LIMITS } from '../../shared/validation.ts';
import { accuracy, answeredElapsedMs, isScored, points } from '../../shared/scoring.ts';
import { isOnScale } from '../../shared/scale.ts';
import { AUTO_ADVANCE_S } from '../../shared/auto.ts';
import { PIN_DROP_MS, isPoint } from '../../shared/pin.ts';
import { MAX_IDEAS, MIN_IDEAS_TO_VOTE, addIdeas, cleanVotes, rankIdeas, votableIdeas, type Idea } from '../../shared/brainstorm.ts';
import type { Clock } from './clock.ts';
import { normalizeText } from '../../shared/text.ts';

// "Léa", "lea" and "LÉA " are the same player; a name of emoji only is compared as typed
const nameKey = (name: string): string => normalizeText(name) || name.toLocaleLowerCase();
import { sanitizeAvatar, sanitizeColor, sanitizeName, validAvatar } from './names.ts';
import { encodeDressed, randomDressed } from '../../shared/dressed.ts';
import { MAX_TEAMS, TEAM_PRESETS, teamScore, type Team } from './teams.ts';
import { computeAwards, computeFacts } from './facts.ts';
import { buildArchive, buildResults, type QuestionLog } from './results.ts';
import { TRACKS } from '../../shared/music.ts';
import { buildHostView, buildPlayerView, computeReveal,
  liveRoster, type ViewSource } from './views.ts';

export type { GameMode, Phase };
export type ChangeScope = 'all' | 'hosts' | { players: string[] };
export type JoinError = 'started' | 'full' | 'name' | 'refused';
export type AnswerError = 'phase' | 'stale' | 'duplicate' | 'shape' | 'unknown';
export type TeamError = 'phase' | 'name' | 'limit';

const REVEAL_SETTLE_MS = 1500;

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

/** Someone who asked to join after the start; `accepted` ones wait for the current question to end. */
type JoinRequest = { id: string; token: string; name: string; avatar: string; color: string; device: string | null; accepted: boolean; connected: boolean; graceTimer: unknown };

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
  /** points earned on the last scored question, kept until the next one */
  lastGain: number;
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

/**
 * A new order for the slides: the ones marked `keepPlace` stay at their number, the others are shuffled
 * among the free numbers. Returns a new array; the input is left as it is.
 */
export function arrangeQuestions(questions: readonly Question[], random: () => number): Question[] {
  const free = questions.flatMap((q, i) => (q.keepPlace ? [] : [i]));
  const moved = shuffle(free.map((i) => questions[i]!), random);
  const out = questions.slice();
  free.forEach((at, k) => {
    out[at] = moved[k]!;
  });
  return out;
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
  protected shuffleQuestions = false;
  protected muted = false;
  protected musicOn = true;
  protected reactionsOn = true;
  /** play order of TRACKS, shuffled once per game */
  protected musicOrder: number[] = [];
  protected musicAt = 0;
  protected showLeaderboard = true;
  protected readonly players = new Map<string, PlayerState>();
  protected readonly requests = new Map<string, JoinRequest>();
  protected autoAdmitOn = false;
  protected lateScore: LateScore = 'last';
  /** phones the animator turned away: they may not ask again in this game */
  protected readonly refusedDevices = new Set<string>();
  protected remoteConnected = false;
  protected open: OpenQuestion | null = null;
  protected readonly answers = new Map<string, AnswerRecord>();
  protected results = new Map<string, QuestionResult>();
  private teamGains = new Map<string, number>();
  protected _mode: GameMode = 'solo';
  protected readonly teams = new Map<string, Team>();
  /** display permutation of the current question, fixed as soon as it is shown */
  protected display: number[] | null = null;
  protected facts: Fact[] = [];
  protected awards: Award[] = [];
  protected pollCount = 0;
  protected scoredCount = 0;
  protected readonly teamRanks = new Map<string, { rank: number; prevRank: number }>();
  /** every scored question as it was played, for the end-of-game results */
  private readonly log: QuestionLog[] = [];
  /** brainstorm: which round is running, the ideas sent so far and each player's votes (reset with every question) */
  protected stage: 'ideas' | 'vote' = 'ideas';
  protected ideas: Idea[] = [];
  protected readonly votes = new Map<string, number[]>();
  protected readonly avatarLocked = new Set<string>();
  protected showAuthorsOn = false;
  private resultsShown: ResultsTarget = 'podium';
  private cache: { entries?: PlayerEntry[]; byId?: Map<string, PlayerEntry>; teams?: TeamEntry[]; reveal?: Reveal | PollReveal | null; gameResults?: GameResults } = {};

  private timer: unknown = null;
  private pausedAt: number | null = null;
  private timerFn: (() => void) | null = null;
  private deadline = 0;
  /** length of the running countdown as first set (a resume after a pause keeps it), so a bar can show the share left */
  private timerTotal = 0;
  /** seconds a correction, a standings screen or a slide stays before the game moves on by itself; 0 = the animator presses */
  protected autoAdvanceS = 0;
  /** the running timer is the automatic step (not a question's own countdown) */
  private autoTimer = false;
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
    this.musicOrder = shuffle(TRACKS.map((_, i) => i), this.random);
    this.questions = opts.quiz.questions;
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

  totalMs(): number {
    return this.timerTotal;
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

  playerIds(): string[] {
    return [...this.players.keys()];
  }

  hasAnswered(playerId: string): boolean {
    return this.answers.has(playerId);
  }

  setShuffleQuestions(on: boolean): void {
    if (this._phase !== 'lobby') return;
    this.shuffleQuestions = on;
    this.notify('hosts');
  }

  /** Sound is played by the TV screen; the remote can toggle it, so the flag lives in the room. */
  setMuted(on: boolean): void {
    if (this.muted === on) return;
    this.muted = on;
    this.notify('hosts');
  }

  get reactions(): boolean {
    return this.reactionsOn;
  }

  setReactions(on: boolean): void {
    if (this.reactionsOn === on) return;
    this.reactionsOn = on;
    this.notify('all');
  }

  setMusic(on: boolean): void {
    if (this.musicOn === on) return;
    this.musicOn = on;
    this.notify('hosts');
  }

  /**
   * Next track, only if `from` is still the one playing: the TV's "ended" and a remote tap
   * can arrive for the same track, and must not skip two.
   */
  skipTrack(from: number): void {
    if (this.musicOrder.length === 0 || this.musicOrder[this.musicAt] !== from) return;
    this.musicAt = (this.musicAt + 1) % this.musicOrder.length;
    this.notify('hosts');
  }

  get autoAdvance(): number {
    return this.autoAdvanceS;
  }

  /** Delay of the automatic walk-through: 0 (off) or one of AUTO_ADVANCE_S; the remote may change it mid-game. */
  setAutoAdvance(seconds: number): void {
    if (!AUTO_ADVANCE_S.includes(seconds) || seconds === this.autoAdvanceS) return;
    this.autoAdvanceS = seconds;
    if (seconds === 0 && this.autoTimer) this.clearTimer();
    else if (seconds > 0 && this.timer === null && this.pausedRemaining === null) this.startAuto();
    this.notify('hosts');
  }

  /** Every question played and what each player answered, for the history. */
  archive(): ArchivedResults {
    return buildArchive(this.log, this.cache.entries ??= this.buildEntries(), this.showAuthorsOn);
  }

  get showAuthors(): boolean {
    return this.showAuthorsOn;
  }

  /** Whether the ranking of a brainstorm names who had each idea; the remote decides, even after the reveal. */
  setShowAuthors(on: boolean): void {
    if (this.showAuthorsOn === on) return;
    this.showAuthorsOn = on;
    this.notify('all');
  }

  /** Whether a standings screen follows each scored question; the remote may change it mid-game. */
  setShowLeaderboard(on: boolean): void {
    if (this.showLeaderboard === on) return;
    this.showLeaderboard = on;
    this.notify('hosts');
  }

  // ---- players ----

  addPlayer(input: { name: string; avatar: string; color: string; device?: string | undefined }):
    | { ok: true; playerId: string; token: string; resumed?: true; pending?: true }
    | { ok: false; error: JoinError } {
    const device = typeof input.device === 'string' && input.device ? input.device.slice(0, 64) : null;
    if (this._phase !== 'lobby' && device && this.refusedDevices.has(device)) return { ok: false, error: 'refused' };
    const back = this.disconnectedNamed(input.name);
    if (back) return this.reclaim(back);
    if (this._phase === 'podium') return { ok: false, error: 'started' };
    if (this.players.size + this.requests.size >= this.maxPlayers) return { ok: false, error: 'full' };
    const name = sanitizeName(input.name, [...this.players.values(), ...this.requests.values()].map((p) => p.name));
    if (!name) return { ok: false, error: 'name' };
    if (this._phase !== 'lobby') return this.request({ name, avatar: sanitizeAvatar(input.avatar), color: sanitizeColor(input.color), device });

    const player: PlayerState = {
      id: randomUUID(),
      token: randomUUID(),
      name,
      avatar: sanitizeAvatar(input.avatar),
      color: sanitizeColor(input.color),
      teamId: null,
      score: 0,
      lastGain: 0,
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
    this.notify('all');
    return { ok: true, playerId: player.id, token: player.token };
  }

  /** Lobby only: a player changes their avatar (emoji or drawing) and/or colour; every field is checked. */
  setProfile(playerId: string, input: { avatar?: unknown; color?: unknown }): { ok: true } | { ok: false; error: 'role' | 'started' | 'shape' | 'locked' } {
    const p = this.players.get(playerId);
    if (!p) return { ok: false, error: 'role' };
    if (this._phase !== 'lobby') return { ok: false, error: 'started' };
    const avatar = input.avatar === undefined ? undefined : validAvatar(input.avatar);
    const color = input.color === undefined ? undefined : typeof input.color === 'string' && /^#[0-9a-f]{6}$/i.test(input.color) ? input.color.toLowerCase() : null;
    if (avatar === null || color === null || (avatar === undefined && color === undefined)) return { ok: false, error: 'shape' };
    if (avatar !== undefined && this.avatarLocked.has(playerId)) return { ok: false, error: 'locked' };
    if (avatar !== undefined) p.avatar = avatar;
    if (color !== undefined) p.color = color;
    this.notify('all');
    return { ok: true };
  }

  /** The animator swaps a player's avatar for a random dressed-up animal; that player can't change it again. */
  resetAvatar(playerId: string): boolean {
    const p = this.players.get(playerId);
    if (!p) return false;
    p.avatar = encodeDressed(randomDressed());
    this.avatarLocked.add(playerId);
    this.notify('all');
    return true;
  }

  // ---- joining after the start ----

  private request(who: { name: string; avatar: string; color: string; device: string | null }): { ok: true; playerId: string; token: string; pending: true } {
    const r: JoinRequest = { id: randomUUID(), token: randomUUID(), ...who, accepted: this.autoAdmitOn, connected: true, graceTimer: null };
    this.requests.set(r.id, r);
    if (r.accepted) this.admitAccepted();
    this.notify('hosts');
    return { ok: true, playerId: r.id, token: r.token, pending: true };
  }

  isPending(id: string): boolean {
    return this.requests.has(id);
  }

  requestIds(): string[] {
    return [...this.requests.keys()];
  }

  /** The remote's answer to a request; false if there is no such request (left, already answered). */
  admit(requestId: string, accept: boolean): boolean {
    const r = this.requests.get(requestId);
    if (!r || r.accepted) return false;
    if (accept) {
      r.accepted = true;
      this.admitAccepted();
    } else {
      if (r.device) this.refusedDevices.add(r.device);
      this.dropRequest(r);
    }
    this.notify('hosts');
    return true;
  }

  /** Every waiting request accepted at once; returns how many there were. */
  admitAll(): number {
    const waiting = [...this.requests.values()].filter((r) => !r.accepted);
    if (waiting.length === 0) return 0;
    for (const r of waiting) r.accepted = true;
    this.admitAccepted();
    this.notify('hosts');
    return waiting.length;
  }

  setAutoAdmit(on: boolean): void {
    if (this.autoAdmitOn === on) return;
    this.autoAdmitOn = on;
    if (on) {
      for (const r of this.requests.values()) r.accepted = true;
      this.admitAccepted();
    }
    this.notify('hosts');
  }

  /** Without a remote, the TV shows the requests itself so someone can let the players in. */
  setRemoteConnected(on: boolean): void {
    if (this.remoteConnected === on) return;
    this.remoteConnected = on;
    this.notify('hosts');
  }

  private waitingRequests(): Admission['requests'] {
    return [...this.requests.values()].filter((r) => !r.accepted).map(({ id, name, avatar, color }) => ({ id, name, avatar, color }));
  }

  setLateScore(score: LateScore): void {
    if (this.lateScore === score) return;
    this.lateScore = score;
    this.notify('hosts');
  }

  private dropRequest(r: JoinRequest): void {
    if (r.graceTimer !== null) this.clock.clearTimeout(r.graceTimer);
    this.requests.delete(r.id);
  }

  /**
   * Accepted requests become players, but never in the middle of a question (or its correction, which
   * they did not see): they wait for the next screen between questions.
   */
  private admitAccepted(betweenSlides = false): void {
    if (!betweenSlides && (this._phase === 'reading' || this._phase === 'answering' || this._phase === 'reveal')) return;
    const ready = [...this.requests.values()].filter((r) => r.accepted);
    if (ready.length === 0) return;
    const scores = [...this.players.values()].map((p) => p.score);
    const start = this.lateScore === 'last' && scores.length > 0 ? Math.min(...scores) : 0;
    for (const r of ready) {
      this.dropRequest(r);
      const rank = 1 + [...this.players.values()].filter((p) => p.score > start).length;
      this.players.set(r.id, {
        id: r.id, token: r.token, name: r.name, avatar: r.avatar, color: r.color,
        teamId: null, score: start, lastGain: 0, streak: 0, bestStreak: 0, missStreak: 0,
        connected: r.connected, graceTimer: null, rank, prevRank: 0, correctTimesMs: [], pollMajorityVotes: 0,
      });
    }
    if (this._mode === 'teams') this.placeUnassignedPlayers();
    this.notify('all');
  }

  /** Whether joining under this name would take a disconnected player's seat back (never rate limited). */
  takesSeatBack(name: string): boolean {
    return this.disconnectedNamed(name) !== null;
  }

  /** A phone that lost its session (back button, closed tab, other device) gets in again by typing the same name. */
  private disconnectedNamed(raw: string): PlayerState | null {
    const clean = sanitizeName(raw, []);
    if (!clean) return null;
    const name = nameKey(clean);
    for (const p of this.players.values()) if (!p.connected && nameKey(p.name) === name) return p;
    return null;
  }

  // a new token, so the phone that lost the seat cannot silently take it back
  private reclaim(p: PlayerState): { ok: true; playerId: string; token: string; resumed: true } {
    if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
    p.graceTimer = null;
    p.token = randomUUID();
    p.connected = true;
    this.notify('all');
    return { ok: true, playerId: p.id, token: p.token, resumed: true };
  }

  reconnectPlayer(playerId: string, token: string): boolean {
    const r = this.requests.get(playerId);
    if (r) {
      if (r.token !== token) return false;
      if (r.graceTimer !== null) this.clock.clearTimeout(r.graceTimer);
      r.graceTimer = null;
      r.connected = true;
      return true;
    }
    const p = this.players.get(playerId);
    if (!p || p.token !== token) return false;
    if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
    p.graceTimer = null;
    p.connected = true;
    this.notify('hosts');
    return true;
  }

  disconnectPlayer(playerId: string): void {
    const r = this.requests.get(playerId);
    if (r) {
      r.connected = false;
      r.graceTimer = this.clock.setTimeout(() => {
        this.dropRequest(r);
        this.notify('hosts');
      }, this.graceMs);
      return;
    }
    const p = this.players.get(playerId);
    if (!p || !p.connected) return;
    p.connected = false;
    // Once the game has started a locked phone or a network cut must not cost the player their score:
    // they keep their place until the end. In the lobby the seat is freed after the grace period.
    if (this._phase === 'lobby') p.graceTimer = this.clock.setTimeout(() => this.removePlayer(playerId), this.graceMs);
    this.notify('hosts');
    this.maybeAutoReveal();
  }

  kick(playerId: string): boolean {
    const r = this.requests.get(playerId);
    if (r) {
      this.dropRequest(r);
      this.notify('hosts');
      return true;
    }
    return this.removePlayer(playerId);
  }

  protected removePlayer(playerId: string): boolean {
    const p = this.players.get(playerId);
    if (!p) return false;
    if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
    this.players.delete(playerId);
    this.answers.delete(playerId);
    this.votes.delete(playerId);
    this.avatarLocked.delete(playerId);
    for (const other of this.players.values()) {
      if (other.rank > p.rank) other.rank -= 1;
      if (p.prevRank > 0 && other.prevRank > p.prevRank) other.prevRank -= 1;
    }
    this.onPlayerRemoved(p);
    this.notify('all');
    this.maybeAutoReveal();
    return true;
  }

  /** Extension point for team bookkeeping. */
  protected onPlayerRemoved(_p: PlayerState): void {}

  // ---- views ----

  /** Every state change goes through here so memoized view parts never go stale. */
  protected notify(scope: ChangeScope): void {
    this.cache = {};
    this.onChange(scope);
  }

  /** On the podium, switch the TV between the podium, the results grid and one question's answers. */
  showResults(target: ResultsTarget): boolean {
    if (this._phase !== 'podium') return false;
    if (typeof target === 'number' && (!Number.isInteger(target) || target < 0 || target >= this.log.length)) return false;
    if (target === this.resultsShown) return false;
    this.resultsShown = target;
    this.notify('hosts');
    return true;
  }

  hostView(): HostView {
    return buildHostView(this.viewSource());
  }

  /** The host view plus live answers, for the remote only: the TV must not show votes before the reveal. */
  remoteView(): RemoteView {
    const running = this._phase === 'reading' || this._phase === 'answering';
    const source = this.viewSource();
    // the remote always sees who had which idea, and keeps seeing the tally after the reveal (it picks what the TV shows)
    const brainstorm = this._phase === 'reveal' && this.open?.question.type === 'brainstorm';
    const live = running || brainstorm ? computeReveal({ ...source, showAuthors: true }) : null;
    const admission: Admission = {
      auto: this.autoAdmitOn,
      lateScore: this.lateScore,
      requests: this.waitingRequests(),
    };
    return { ...this.hostView(), live, roster: running || this._phase === 'reveal' ? liveRoster(source) : null, admission };
  }

  playerView(playerId: string): PlayerView | null {
    return buildPlayerView(this.viewSource(), playerId);
  }

  private viewSource(): ViewSource {
    return {
      code: this.code,
      quiz: this.quiz,
      mode: this._mode,
      shuffleQuestions: this.shuffleQuestions,
      muted: this.muted,
      reactions: this.reactionsOn,
      music: { on: this.musicOn, track: this.musicOrder[this.musicAt] ?? null },
      showLeaderboard: this.showLeaderboard,
      showAuthors: this.showAuthorsOn,
      brainstorm: { stage: this.stage, ideas: this.ideas, votes: this.votes },
      paused: this.paused,
      phase: this._phase,
      index: this.index,
      questions: this.questions,
      display: this.display,
      open: this.open,
      answers: this.answers,
      results: this.results,
      facts: this.facts,
      awards: this.awards,
      remainingMs: this.remainingMs(),
      totalMs: this.timerTotal,
      autoAdvance: this.autoAdvanceS,
      autoNext: this.autoNext(),
      requests: this.remoteConnected ? [] : this.waitingRequests(),
      connectedCount: [...this.players.values()].filter((p) => p.connected).length,
      entries: () => (this.cache.entries ??= this.buildEntries()),
      entry: (id) => {
        this.cache.byId ??= new Map((this.cache.entries ??= this.buildEntries()).map((e) => [e.id, e]));
        return this.cache.byId.get(id);
      },
      avatarLocked: (id) => this.avatarLocked.has(id),
      teamEntries: () => (this.cache.teams ??= this.buildTeamEntries()),
      graded: this.log.length,
      gameResults: () => {
        if (this._phase !== 'podium' || this.resultsShown === 'podium') return null;
        return (this.cache.gameResults ??= buildResults(this.log, this.cache.entries ??= this.buildEntries(), typeof this.resultsShown === 'number' ? this.resultsShown : null, this.showAuthorsOn));
      },
      reveal: () => {
        if (this.cache.reveal === undefined) this.cache.reveal = this._phase === 'reveal' ? computeReveal({ open: this.open, answers: this.answers, results: this.results, brainstorm: { stage: this.stage, ideas: this.ideas, votes: this.votes }, showAuthors: this.showAuthorsOn }) : null;
        return this.cache.reveal;
      },
    };
  }

  private buildEntries(): PlayerEntry[] {
    return [...this.players.values()]
      .sort((a, b) => a.rank - b.rank)
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        teamId: p.teamId,
        score: p.score,
        rank: p.rank,
        delta: p.prevRank > 0 ? p.prevRank - p.rank : 0,
        gained: p.lastGain,
        streak: p.streak,
        connected: p.connected,
      }));
  }

  private buildTeamEntries(): TeamEntry[] {
    return this.teamStandings().map((st, i) => {
      const team = this.teams.get(st.id) as Team;
      const r = this.teamRanks.get(st.id);
      return { ...team, score: st.score, rank: r?.rank ?? i + 1, delta: r ? r.prevRank - r.rank : 0, gained: this.teamGains.get(st.id) ?? 0, members: st.members };
    });
  }

  // ---- teams ----

  get mode(): GameMode {
    return this._mode;
  }

  setMode(mode: GameMode): void {
    if (this._phase !== 'lobby') return;
    this._mode = mode;
    this.notify('all');
  }

  teamList(): Team[] {
    return [...this.teams.values()];
  }

  teamMembers(teamId: string): string[] {
    return [...this.players.values()].filter((p) => p.teamId === teamId).map((p) => p.id);
  }

  /** `name: null` picks the next unused preset (host "add a team" button); a blank string is an error. */
  createTeam(name: string | null, color: string, byPlayerId?: string): { ok: true; teamId: string } | { ok: false; error: TeamError } {
    if (this._phase !== 'lobby') return { ok: false, error: 'phase' };
    if (this.teams.size >= MAX_TEAMS) return { ok: false, error: 'limit' };
    const taken = this.teamList();
    const preset = TEAM_PRESETS.find((p) => !taken.some((t) => t.name === p.name || t.color === p.color)) ?? TEAM_PRESETS[taken.length % TEAM_PRESETS.length]!;
    const clean = sanitizeName(name ?? preset.name, taken.map((t) => t.name));
    if (!clean) return { ok: false, error: 'name' };
    const team: Team = { id: randomUUID(), name: clean, color: /^#[0-9a-f]{6}$/i.test(color) ? sanitizeColor(color) : preset.color };
    this.teams.set(team.id, team);
    const creator = byPlayerId ? this.players.get(byPlayerId) : undefined;
    if (creator) creator.teamId = team.id;
    this.notify('all');
    return { ok: true, teamId: team.id };
  }

  joinTeam(playerId: string, teamId: string): boolean {
    const p = this.players.get(playerId);
    if (this._phase !== 'lobby' || !p || !this.teams.has(teamId)) return false;
    p.teamId = teamId;
    this.notify('all');
    return true;
  }

  deleteTeam(teamId: string): void {
    if (this._phase !== 'lobby' || !this.teams.delete(teamId)) return;
    for (const p of this.players.values()) if (p.teamId === teamId) p.teamId = null;
    this.notify('all');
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
    this.notify('all');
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
    // a paused question stays as it is: resume first, so nobody is revealed behind the pause screen
    if (this.paused) return false;
    switch (this._phase) {
      case 'lobby':
        // the TV and the remote grey the button out, but a raw socket event must not start an empty game
        if (this.questions.length === 0 || this.players.size === 0) return false;
        this.beforeStart();
        this.goTo(0);
        return true;
      case 'reading':
        this.openAnswers();
        return true;
      case 'answering':
        // a brainstorm has two rounds: the animator ends the ideas first, then the vote
        if (this.open?.question.type === 'brainstorm' && this.stage === 'ideas') this.endIdeas();
        else this.reveal();
        return true;
      case 'reveal': {
        const q = this.questions[this.index];
        const isLast = this.index >= this.questions.length - 1;
        if (q && isScored(q) && !isLast && this.showLeaderboard) this.enter('leaderboard');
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
    this.pausedAt = this.clock.now();
    this.clock.clearTimeout(this.timer);
    this.timer = null;
    this.notify('all');
    return true;
  }

  resume(): boolean {
    if (this.pausedRemaining === null || !this.timerFn) return false;
    const remaining = this.pausedRemaining;
    this.pausedRemaining = null;
    // the answer clock stops during a pause, so speed points ignore it
    if (this.open && this.pausedAt !== null) this.open.openedAt += this.clock.now() - this.pausedAt;
    this.pausedAt = null;
    const total = this.timerTotal;
    this.startTimer(remaining, this.timerFn);
    this.timerTotal = total;
    this.notify('all');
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
    if (this.shuffleQuestions) this.questions = arrangeQuestions(this.questions, this.random);
    if (this._mode === 'teams') this.placeUnassignedPlayers();
  }

  private goTo(i: number): void {
    this.index = i;
    this.answers.clear();
    this.open = null;
    this.results = new Map();
    this.facts = [];
    this.stage = 'ideas';
    this.ideas = [];
    this.votes.clear();
    // the next slide is not shown yet: players accepted meanwhile come in now
    this.admitAccepted(true);
    const q = this.questions[i];
    this.display = q ? this.displayPermutation(q) : null;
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
  protected beforePodium(): void {
    this.awards = computeAwards({
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        rank: p.rank,
        teamId: p.teamId,
        score: p.score,
        bestStreak: p.bestStreak,
        correctTimesMs: p.correctTimesMs,
        pollMajorityVotes: p.pollMajorityVotes,
      })),
      pollCount: this.pollCount,
      mode: this._mode,
    });
  }

  private displayPermutation(q: Question): number[] | null {
    if (q.type === 'quiz' && q.shuffleAnswers) return shuffle(q.options.map((_, i) => i), this.random);
    if (q.type !== 'order') return null;
    const identity = q.items.map((_, i) => i);
    const perm = shuffle(identity, this.random);
    // an already-sorted list would give the answer away
    if (identity.length > 1 && perm.every((v, i) => v === i)) return [...identity.slice(1), 0];
    return perm;
  }

  private openAnswers(): void {
    const q = this.questions[this.index];
    if (!q || q.type === 'content') return;
    this.open = { index: this.index, question: q, displayToOriginal: this.display, openedAt: this.clock.now() };
    this.enter('answering', { ms: q.timeLimit * 1000, fn: () => (q.type === 'brainstorm' ? this.endIdeas() : this.reveal()) });
  }

  /** Closes the ideas of a brainstorm and opens the vote on them; with too few ideas there is nothing to vote on. */
  private endIdeas(): void {
    const q = this.open?.question;
    if (this._phase !== 'answering' || q?.type !== 'brainstorm' || this.stage !== 'ideas') return;
    if (q.votes === 0 || this.ideas.length < MIN_IDEAS_TO_VOTE) {
      this.reveal();
      return;
    }
    this.stage = 'vote';
    this.startTimer(q.voteTime * 1000, () => this.reveal());
    this.notify('all');
    this.maybeAutoReveal();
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
    const teamBefore = scored ? new Map(this.teamStandings().map((st) => [st.id, st.score])) : null;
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
      p.lastGain = pts;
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
    this.log.push({
      n: scored ? this.log.filter((l) => l.n !== null).length + 1 : null,
      question: q,
      ideas: q.type === 'brainstorm' ? rankIdeas(this.ideas, this.votes) : undefined,
      answers: [...this.answers].map(([playerId, rec]) => ({
        playerId,
        answer: rec.original,
        accuracy: results.get(playerId)?.accuracy ?? 0,
        points: results.get(playerId)?.points ?? 0,
        elapsedMs: rec.elapsedMs,
      })),
    });
    if (teamBefore) this.teamGains = new Map(this.teamStandings().map((st) => [st.id, st.score - (teamBefore.get(st.id) ?? 0)]));
    if (scored) {
      const firstScored = this.scoredCount === 0;
      this.scoredCount += 1;
      this.updateRanks(firstScored);
      this.facts = computeFacts({
        firstScored,
        players: [...this.players.values()].map((p) => ({
          id: p.id,
          rank: p.rank,
          prevRank: p.prevRank,
          streak: p.streak,
          missStreak: p.missStreak,
          connected: p.connected,
          accuracy: results.get(p.id)?.accuracy ?? 0,
          elapsedMs: results.get(p.id)?.elapsedMs ?? null,
        })),
      });
    } else if (q.type === 'poll') {
      this.pollCount += 1;
      this.countPollMajority(q.options.length);
    }
  }

  private countPollMajority(size: number): void {
    const counts = new Array<number>(size).fill(0);
    for (const rec of this.answers.values()) if ('choices' in rec.original) for (const c of rec.original.choices) counts[c] = (counts[c] ?? 0) + 1;
    const top = Math.max(...counts);
    if (top === 0) return;
    for (const [playerId, rec] of this.answers) {
      const p = this.players.get(playerId);
      if (p && 'choices' in rec.original && rec.original.choices.some((c) => counts[c] === top)) p.pollMajorityVotes += 1;
    }
  }

  /** Ranks move only at reveal, so `delta` stays stable across the following views. */
  protected updateRanks(firstScored: boolean): void {
    // Equal scores share a rank (1, 2, 2, 4): nobody is "second" by join order.
    const rankOf = (score: number, scores: number[]) => 1 + scores.filter((x) => x > score).length;
    const scores = [...this.players.values()].map((p) => p.score);
    for (const p of this.players.values()) {
      const rank = rankOf(p.score, scores);
      p.prevRank = firstScored ? rank : p.rank;
      p.rank = rank;
    }
    const standings = this.teamStandings();
    const teamScores = standings.map((t) => t.score);
    for (const t of standings) {
      const rank = rankOf(t.score, teamScores);
      const old = this.teamRanks.get(t.id);
      this.teamRanks.set(t.id, { prevRank: firstScored || !old ? rank : old.rank, rank });
    }
  }

  private teamStandings(): { id: string; score: number; members: number }[] {
    return this.teamList()
      .map((t) => {
        const scores = [...this.players.values()].filter((p) => p.teamId === t.id).map((p) => p.score);
        return { id: t.id, score: teamScore(scores), members: scores.length };
      })
      .sort((a, b) => b.score - a.score);
  }

  private maybeAutoReveal(): void {
    if (this._phase !== 'answering' || this.paused) return;
    const connected = [...this.players.values()].filter((p) => p.connected);
    if (connected.length === 0) return;
    if (this.open?.question.type === 'brainstorm') {
      if (this.stage === 'ideas') {
        if (this.ideas.length >= MAX_IDEAS || connected.every((p) => this.answers.has(p.id))) this.endIdeas();
      } else if (connected.filter((p) => votableIdeas(this.ideas, p.id).length > 0).every((p) => this.votes.has(p.id))) {
        // whoever has nothing to vote for (all the ideas are theirs) is not waited for
        this.reveal();
      }
      return;
    }
    if (connected.every((p) => this.answers.has(p.id))) this.reveal();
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
    const q = this.open.question;
    if (q.type === 'brainstorm' && this.stage === 'vote') {
      if (this.votes.has(playerId)) return { ok: false, error: 'duplicate' };
      const votes = 'votes' in answer ? cleanVotes(this.ideas, playerId, answer.votes, q.votes) : null;
      if (!votes) return { ok: false, error: 'shape' };
      this.votes.set(playerId, votes);
      this.notify({ players: [playerId] });
      this.notify('hosts');
      this.maybeAutoReveal();
      return { ok: true };
    }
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
    if ('ideas' in original) this.ideas = addIdeas(this.ideas, playerId, original.ideas);
    this.notify({ players: [playerId] });
    this.notify('hosts');
    this.maybeAutoReveal();
    return { ok: true };
  }

  // ---- timers ----

  protected enter(phase: Phase, timer?: { ms: number; fn: () => void }): void {
    this.clearTimer();
    this._phase = phase;
    if (phase === 'leaderboard') this.admitAccepted();
    if (timer) this.startTimer(timer.ms, timer.fn);
    else this.startAuto();
    this.notify('all');
  }

  /** How long the current screen waits before moving on by itself, or null when it waits for the animator. */
  private autoDelayMs(): number | null {
    if (this.autoAdvanceS === 0) return null;
    const base = this.autoAdvanceS * 1000;
    switch (this._phase) {
      case 'reveal': {
        // the correction first plays its animation (the suspense, the dropping pins), then it is read
        const q = this.questions[this.index];
        return base + REVEAL_SETTLE_MS + (q?.type === 'pin' ? PIN_DROP_MS : 0);
      }
      case 'leaderboard':
        return base;
      case 'content':
        // a slide is something to read: twice as long
        return base * 2;
      default:
        return null;
    }
  }

  private startAuto(): void {
    const ms = this.autoDelayMs();
    if (ms === null) return;
    const phase = this._phase;
    this.startTimer(ms, () => void this.next(phase));
    this.autoTimer = true;
  }

  /** The automatic step still to come, for the TV's "next in …". */
  autoNext(): { remainingMs: number; totalMs: number } | null {
    return this.autoTimer && this.timer !== null ? { remainingMs: this.remainingMs(), totalMs: this.timerTotal } : null;
  }

  private startTimer(ms: number, fn: () => void): void {
    this.clearTimer();
    this.timerFn = fn;
    this.timerTotal = ms;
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
    this.autoTimer = false;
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
    case 'word_cloud': {
      if (!('words' in answer) || !Array.isArray(answer.words)) return null;
      if (!answer.words.every((w) => typeof w === 'string')) return null;
      const words = answer.words.map((w) => w.trim());
      if (words.length === 0 || words.length > q.maxWords || words.some((w) => w.length === 0 || w.length > LIMITS.cloudWord)) return null;
      return { words };
    }
    case 'brainstorm': {
      if (!('ideas' in answer) || !Array.isArray(answer.ideas) || !answer.ideas.every((w) => typeof w === 'string')) return null;
      const ideas = answer.ideas.map((w) => w.trim());
      if (ideas.length === 0 || ideas.length > q.maxIdeas || ideas.some((w) => w.length === 0 || w.length > LIMITS.idea)) return null;
      return { ideas };
    }
    case 'scale':
      return 'value' in answer && isOnScale(q.scale, answer.value) ? { value: answer.value } : null;
    case 'pin':
      return 'x' in answer && isPoint(answer) ? { x: answer.x, y: answer.y } : null;
  }
}
