import type { Award, Fact, GameMode } from '../../shared/protocol.ts';

export type FactPlayer = {
  id: string;
  rank: number;
  prevRank: number;
  streak: number;
  missStreak: number;
  connected: boolean;
  accuracy: number;
  elapsedMs: number | null;
};

const MAX_FACTS = 3;
const STREAK_MIN = 3;
const LONELY_MIN_PLAYERS = 3;
const PODIUM = 3;

function maxBy<T>(items: T[], score: (t: T) => number): T | undefined {
  let best: T | undefined;
  for (const it of items) if (best === undefined || score(it) > score(best)) best = it;
  return best;
}

/** Funny one-liners for the reveal, most surprising first. */
export function computeFacts(input: { players: FactPlayer[]; firstScored: boolean }): Fact[] {
  const players = [...input.players].sort((a, b) => a.rank - b.rank);
  const right = players.filter((p) => p.accuracy > 0);
  const facts: Fact[] = [];

  // "nobody found it" only when someone tried; silence already has its own line on the reveal
  const answered = players.filter((p) => p.elapsedMs !== null);
  if (answered.length > 0 && right.length === 0) facts.push({ kind: 'nobody' });
  // "alone against everyone" is only true when at least two others answered, and got it wrong
  const wrong = answered.filter((p) => p.accuracy <= 0);
  if (right.length === 1 && wrong.length >= LONELY_MIN_PLAYERS - 1) facts.push({ kind: 'lonely', playerId: right[0]!.id });

  if (!input.firstScored) {
    for (const p of players) {
      if (p.rank > PODIUM || p.prevRank <= p.rank || p.accuracy <= 0) continue;
      const overtaken = players.find((q) => q.rank > p.rank && q.prevRank < p.prevRank);
      if (overtaken) {
        facts.push({ kind: 'overtake', playerId: p.id, overtakenId: overtaken.id });
        break;
      }
    }
  }

  const hot = maxBy(right, (p) => p.streak);
  if (hot && hot.streak >= STREAK_MIN) facts.push({ kind: 'streak', playerId: hot.id, count: hot.streak });

  const cold = maxBy(players.filter((p) => p.connected), (p) => p.missStreak);
  if (cold && cold.missStreak >= STREAK_MIN) facts.push({ kind: 'coldStreak', playerId: cold.id, count: cold.missStreak });

  const fastest = maxBy(right.filter((p) => p.elapsedMs !== null), (p) => -(p.elapsedMs as number));
  if (fastest) facts.push({ kind: 'fastest', playerId: fastest.id, ms: fastest.elapsedMs as number });

  return facts.slice(0, MAX_FACTS);
}

export type AwardPlayer = {
  id: string;
  rank: number;
  teamId: string | null;
  score: number;
  bestStreak: number;
  correctTimesMs: number[];
  pollMajorityVotes: number;
};

const FASTEST_MIN_ANSWERS = 2;
const LANTERNE_MIN_PLAYERS = 3;
const BEST_STREAK_MIN = 2;

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function computeAwards(input: { players: AwardPlayer[]; pollCount: number; mode: GameMode }): Award[] {
  const players = [...input.players].sort((a, b) => a.rank - b.rank);
  const awards: Award[] = [];

  const fastest = maxBy(players.filter((p) => p.correctTimesMs.length >= FASTEST_MIN_ANSWERS), (p) => -average(p.correctTimesMs));
  if (fastest) awards.push({ kind: 'fastest', playerId: fastest.id });

  const last = players.at(-1);
  if (last && players.length >= LANTERNE_MIN_PLAYERS && last.score < players[0]!.score) awards.push({ kind: 'lanterneRouge', playerId: last.id });

  if (input.pollCount > 0) {
    const king = maxBy(players, (p) => p.pollMajorityVotes);
    if (king && king.pollMajorityVotes > 0) awards.push({ kind: 'pollKing', playerId: king.id });
  }

  const streaker = maxBy(players, (p) => p.bestStreak);
  if (streaker && streaker.bestStreak >= BEST_STREAK_MIN) awards.push({ kind: 'bestStreak', playerId: streaker.id });

  if (input.mode === 'teams') {
    const teamIds = [...new Set(players.map((p) => p.teamId).filter((t): t is string => t !== null))];
    for (const teamId of teamIds) {
      const mvp = maxBy(players.filter((p) => p.teamId === teamId), (p) => p.score);
      if (mvp) awards.push({ kind: 'mvp', playerId: mvp.id, teamId });
    }
  }
  return awards;
}
