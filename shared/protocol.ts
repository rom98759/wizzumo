import type { Answer, ContentSlide, Media, PinBoard, QuestionType, Scale } from './quiz.ts';
import type { ThemeId } from './themes.ts';

export type Phase = 'lobby' | 'reading' | 'answering' | 'reveal' | 'leaderboard' | 'content' | 'podium';
export type GameMode = 'solo' | 'teams';

/** A question as players may see it: never carries the solution. Indices are in display order. */
export type PublicQuestion =
  | { type: 'quiz'; question: string; media: Media; options: string[]; multi: boolean }
  | { type: 'true_false'; question: string; media: Media }
  | { type: 'poll'; question: string; media: Media; options: string[]; multi: boolean }
  | { type: 'slider'; question: string; media: Media; min: number; max: number; step: number; unit: string }
  | { type: 'open'; question: string; media: Media; maxLength: number }
  | { type: 'order'; question: string; media: Media; items: string[] }
  | { type: 'word_cloud'; question: string; media: Media; maxWords: number; maxLength: number }
  | { type: 'scale'; question: string; media: Media; scale: Scale; low: string; high: string }
  /** the board only: the target stays on the server until the reveal */
  | { type: 'pin'; question: string; media: Media; board: PinBoard; opinion: boolean }
  /** `ideas` fills in as they arrive (TV, remote); a phone is offered the vote round's ideas minus its own */
  | { type: 'brainstorm'; question: string; media: Media; stage: 'ideas' | 'vote'; maxIdeas: number; maxLength: number; votes: number; ideas: { id: number; text: string }[] };

/** Indices are in display order. */
export type Reveal =
  | { kind: 'choice'; correct: number[]; counts: number[]; pickedBy: string[][] }
  | { kind: 'slider'; correct: number; margin: number; values: { playerId: string; value: number }[] }
  | { kind: 'open'; accepted: string[]; answers: { text: string; count: number; correct: boolean }[] }
  | { kind: 'order'; correctOrder: number[]; perfectCount: number }
  /** everyone's words, grouped (shared/cloud.ts); public: the whole room sees the cloud */
  | { kind: 'cloud'; words: { text: string; count: number }[] }
  /** how many picked each value of the scale, in scale order (shared/scale.ts derives average and NPS) */
  | { kind: 'scale'; counts: number[] }
  /** every pin, farthest first (the TV drops them in that order); a phone gets only its own */
  /** the ideas ranked by votes; `authors` (player ids) stays empty until the remote chooses to show them */
  | { kind: 'brainstorm'; ideas: { id: number; text: string; votes: number; authors: string[] }[] }
  /** `target: null` = an opinion pin: every pin, in the order they came, `distance` 0 */
  | { kind: 'pin'; target: { x: number; y: number } | null; radius: number; unit: 'km' | '%'; label: string; pins: { playerId: string; x: number; y: number; distance: number }[] };
export type PollReveal = { kind: 'poll'; counts: number[]; pickedBy: string[][] };

export type PlayerEntry = {
  id: string;
  name: string;
  avatar: string;
  color: string;
  teamId: string | null;
  score: number;
  rank: number;
  /** previous rank minus new rank: positive means the player climbed */
  delta: number;
  /** points earned on the last scored question */
  gained: number;
  streak: number;
  connected: boolean;
};
export type TeamEntry = { id: string; name: string; color: string; score: number; rank: number; delta: number; gained: number; members: number };

export type Fact =
  | { kind: 'overtake'; playerId: string; overtakenId: string }
  | { kind: 'streak'; playerId: string; count: number }
  | { kind: 'coldStreak'; playerId: string; count: number }
  | { kind: 'fastest'; playerId: string; ms: number }
  | { kind: 'lonely'; playerId: string }
  | { kind: 'nobody' };

export type AwardKind = 'fastest' | 'lanterneRouge' | 'pollKing' | 'bestStreak' | 'mvp';
export type Award = { kind: AwardKind; playerId: string; teamId?: string };
export type Progress = { index: number; total: number };
/** How a player did compared with the room, for their result screen; `seconds` 0 = a photo finish. */
export type MyLine =
  | { kind: 'fastest' }
  | { kind: 'beat'; name: string; seconds: number }
  | { kind: 'alone' }
  | { kind: 'everyone' }
  | { kind: 'crowd'; wrong: number; others: number }
  | { kind: 'onlyMe' }
  | { kind: 'nobody' }
  | { kind: 'late' };
export type MyResult = { answered: boolean; accuracy: number; points: number; streak: number; score: number; rank: number; line: MyLine | null };

export type MusicState = { on: boolean; track: number | null };

type HostCommon = {
  code: string;
  quizTitle: string;
  theme: ThemeId;
  dark: boolean;
  mode: GameMode;
  shuffleQuestions: boolean;
  muted: boolean;
  /** players may send emoji reactions to the TV */
  reactions: boolean;
  /** background music on the TV; `track` indexes TRACKS (shared/music.ts), null when there is none */
  music: MusicState;
  /** a standings screen after each scored question */
  showLeaderboard: boolean;
  /** seconds each correction, standings screen or slide waits before moving on alone; 0 = the animator presses */
  autoAdvance: number;
  /** the automatic step still to come (time left and whole delay), for the TV's « suite dans… » */
  autoNext: { remainingMs: number; totalMs: number } | null;
  /** the authors of the brainstorm ideas are shown with the ranking (the remote decides) */
  authors: boolean;
  paused: boolean;
  /** players asking to come in, for the TV only when no remote is connected (the remote has `admission`) */
  requests: Admission['requests'];
  players: PlayerEntry[];
  teams: TeamEntry[];
  nextQuestion: PublicQuestion | ContentSlide | null;
};

export type HostView = HostCommon &
  (
    | { phase: 'lobby' }
    | { phase: 'reading'; progress: Progress; question: PublicQuestion; remainingMs: number; totalMs: number }
    | { phase: 'answering'; progress: Progress; question: PublicQuestion; remainingMs: number; totalMs: number; answered: number; total: number }
    | { phase: 'reveal'; progress: Progress; question: PublicQuestion; reveal: Reveal | PollReveal; facts: Fact[] }
    | { phase: 'leaderboard'; progress: Progress; facts: Fact[] }
    | { phase: 'content'; progress: Progress; slide: ContentSlide }
    | { phase: 'podium'; awards: Award[]; graded: number; results: GameResults | null }
  );

/** An answer as shown in the end-of-game results, in the quiz's own order (not a player's shuffled one). */
export type AnswerShown =
  | { kind: 'choice'; labels: string[] }
  | { kind: 'value'; value: number; unit: string }
  | { kind: 'text'; text: string }
  | { kind: 'order'; labels: string[] };
export type ResultCell = 'right' | 'partial' | 'wrong' | 'none';
/** What an opinion question (no right answer, no points) gave, anonymous; `voters` = players who answered. */
export type OpinionShown =
  | { kind: 'poll'; options: string[]; counts: number[]; voters: number }
  | { kind: 'cloud'; words: { text: string; count: number }[]; voters: number }
  | { kind: 'scale'; scale: Scale; low: string; high: string; counts: number[]; voters: number }
  /** ranked by votes; `authors` is empty unless the remote chose to show them */
  | { kind: 'brainstorm'; ideas: { text: string; votes: number; authors: { name: string; avatar: string }[] }[]; voters: number }
  | { kind: 'pin'; board: PinBoard; pins: { x: number; y: number }[]; voters: number };
/** `n` numbers the scored questions only; an opinion question has `n: null`, `correct: null` and its tally in `opinion`. */
export type ResultsQuestion = { n: number | null; type: QuestionType; title: string; media: Media; right: number; total: number; correct: AnswerShown | null; opinion: OpinionShown | null };
export type ResultsAnswer = { id: string; name: string; avatar: string; answer: AnswerShown | null; cell: ResultCell; elapsedMs: number | null; points: number };
export type ResultsTitle =
  | { kind: 'hardest'; question: number; title: string; right: number; total: number }
  | { kind: 'fastest'; name: string; avatar: string; avgMs: number }
  | { kind: 'wrongStreak'; name: string; avatar: string; count: number };
/** The whole game at a glance (grid), or one question with every player's answer (`focus`). */
export type GameResults = {
  questions: ResultsQuestion[];
  players: { id: string; name: string; avatar: string; rank: number; score: number; cells: ResultCell[] }[];
  titles: ResultsTitle[];
  focus: { question: number; answers: ResultsAnswer[] } | null;
};
/** A finished game kept in the history: the grid, and every question's answers in the order of `questions`. */
export type ArchivedResults = Omit<GameResults, 'focus'> & { answers: ResultsAnswer[][] };
/** What the podium shows: the podium itself, the results grid, or one question (index into `questions`). */
export type ResultsTarget = 'podium' | 'grid' | number;

/** What the remote gets: the screen's view plus the answers as they arrive (votes, values, texts). */
/** One player's answer as the remote sees it, before the reveal too; never sent to the TV or the phones. */
export type RosterEntry = { id: string; name: string; avatar: string; status: 'waiting' | 'right' | 'partial' | 'wrong' | 'voted'; elapsedMs: number | null; answer: AnswerShown | null };
/** Points a player let in after the start begins with: none, or the same as the last of the standings. */
export type LateScore = 'zero' | 'last';
/** Players asking to come in once the game has started; the remote lets them in or not. */
export type Admission = { auto: boolean; lateScore: LateScore; requests: { id: string; name: string; avatar: string; color: string }[] };
export type RemoteView = HostView & { live: Reveal | PollReveal | null; roster: RosterEntry[] | null; admission: Admission };

type PlayerCommon = { code: string; quizTitle: string; theme: ThemeId; dark: boolean; mode: GameMode; me: PlayerEntry; paused: boolean; reactions: boolean };

export type PlayerView = PlayerCommon &
  (
    | { phase: 'lobby'; teams: TeamEntry[]; playerCount: number; avatarLocked: boolean }
    | { phase: 'reading'; progress: Progress; question: PublicQuestion; remainingMs: number; totalMs: number }
    | { phase: 'answering'; progress: Progress; question: PublicQuestion; remainingMs: number; totalMs: number; answered: boolean }
    | { phase: 'reveal'; progress: Progress; question: PublicQuestion; result: MyResult; reveal: Reveal | null }
    | { phase: 'leaderboard'; progress: Progress; top: PlayerEntry[]; myTeam: TeamEntry | null }
    | { phase: 'content'; progress: Progress; slide: ContentSlide }
    | { phase: 'podium'; top: PlayerEntry[]; myAwards: Award[]; teams: TeamEntry[] }
  );

export type CloseReason = 'hostLeft' | 'kicked' | 'expired' | 'refused' | 'late';

export type ServerToClient = {
  /** the players' address changed: remotes only (it carries the host token) */
  join: (j: JoinInfo) => void;
  view: (v: HostView | PlayerView) => void;
  /** a phone launched a quiz on this waiting TV */
  'screen:launched': (p: JoinInfo & { code: string; hostToken: string }) => void;
  closed: (r: { reason: CloseReason }) => void;
  /** a player's reaction, to the TV and remotes only; not part of the view (nothing to keep) */
  reaction: (r: { emoji: string; name: string; avatar: string; color: string }) => void;
  /** latency probe: the client just acknowledges */
  ping: (ack: (pong: true) => void) => void;
};

export type AckResult<T> = ({ ok: true } & T) | { ok: false; error: string };
export type Ack<T> = (r: AckResult<T>) => void;
/** remoteUrl carries the host token: only controllers ever receive it. */
/** The join QR code as its grid of modules, row after row ('1' = dark): the TV draws it in its theme. */
export type QrGrid = { size: number; bits: string };
export type JoinInfo = { joinUrl: string; joinUrlCertain: boolean; qr: QrGrid; remoteUrl: string };
export type Empty = Record<never, never>;

export type ClientToServer = {
  'host:create': (p: { quizId: string; origin: string; joinBase?: string; settings?: { mode?: GameMode; shuffleQuestions?: boolean; leaderboard?: boolean; autoAdvance?: number } }, ack: Ack<JoinInfo & { code: string; hostToken: string }>) => void;
  /** also returns the join info so a reloaded TV can redraw its QR code */
  'host:attach': (p: { code: string; hostToken: string; role: 'screen' | 'remote' }, ack: Ack<JoinInfo>) => void;
  'host:setJoinBase': (p: { base: string }, ack: Ack<JoinInfo>) => void;
  /** a TV page with no game offers itself to the phones; `label` is shown on it */
  'screen:wait': (p: { origin: string }, ack: Ack<{ label: string }>) => void;
  'host:settings': (p: { mode?: GameMode; shuffleQuestions?: boolean; muted?: boolean; music?: boolean; reactions?: boolean; leaderboard?: boolean; autoAdvance?: number; authors?: boolean; autoAdmit?: boolean; lateScore?: LateScore }) => void;
  /** let a player who asked during the game in, or not */
  'host:admit': (p: { requestId: string; accept: boolean }, ack: Ack<Empty>) => void;
  'host:admit:all': (p: Empty, ack: Ack<{ count: number }>) => void;
  /** next track, if `from` is still the one playing (the TV sends it when a track ends) */
  'host:music:skip': (p: { from: number }) => void;
  'host:team:create': (p: { name?: string; color?: string }) => void;
  'host:team:delete': (p: { teamId: string }) => void;
  'host:team:shuffle': (p: { count?: number }) => void;
  'host:kick': (p: { playerId: string }) => void;
  'host:avatar:reset': (p: { playerId: string }, ack: Ack<Empty>) => void;
  'host:next': (p: { expected: Phase }) => void;
  'host:results': (p: { show: ResultsTarget }) => void;
  'host:pause': () => void;
  'host:resume': () => void;
  'host:end': () => void;
  /** `pending`: the game has started, the phone waits for the remote to let it in */
  'player:join': (p: { code: string; name: string; avatar: string; color: string; device?: string }, ack: Ack<{ playerId: string; token: string; pending?: true }>) => void;
  'player:attach': (p: { code: string; playerId: string; token: string }, ack: Ack<{ pending?: true }>) => void;
  /** In the lobby the seat is freed; once the game has started the player keeps their score, shown as gone. */
  'player:leave': (p: Empty, ack: Ack<Empty>) => void;
  'player:team:create': (p: { name: string }, ack: Ack<{ teamId: string }>) => void;
  'player:profile': (p: { avatar?: string; color?: string }, ack: Ack<Empty>) => void;
  'player:team:join': (p: { teamId: string }) => void;
  /** one of REACTIONS (shared/reactions.ts), a few per second at most */
  'player:react': (p: { emoji: string }, ack: Ack<Empty>) => void;
  'player:answer': (p: { questionIndex: number; answer: Answer }, ack: Ack<Empty>) => void;
};
