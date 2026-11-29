import { answerKey } from './text.ts';

/** Ideas a wall holds: past that the TV cannot show them and the phones cannot be scrolled through in time. */
export const MAX_IDEAS = 24;
/** With fewer ideas there is nothing to vote on. */
export const MIN_IDEAS_TO_VOTE = 2;

/** `id` = arrival order; `authors` = players who sent it (the same idea typed by two players is one idea). */
export type Idea = { id: number; text: string; authors: string[] };
export type RankedIdea = Idea & { votes: number };

/** The ideas after `playerId` sent `texts`; texts that match an idea already there (case, accents, spaces) join its authors. */
export function addIdeas(ideas: readonly Idea[], playerId: string, texts: readonly string[]): Idea[] {
  const out = ideas.map((i) => ({ ...i, authors: i.authors.slice() }));
  for (const raw of texts) {
    const text = raw.trim();
    const key = answerKey(text);
    if (!key) continue;
    const same = out.find((i) => answerKey(i.text) === key);
    if (same) {
      if (!same.authors.includes(playerId)) same.authors.push(playerId);
    } else if (out.length < MAX_IDEAS) {
      out.push({ id: out.length, text, authors: [playerId] });
    }
  }
  return out;
}

/** What a player may vote for: everything but their own ideas. */
export function votableIdeas<T extends Idea>(ideas: readonly T[], playerId: string): T[] {
  return ideas.filter((i) => !i.authors.includes(playerId));
}

/** A vote as a clean list of distinct votable idea ids, 1 to `max` of them; null when it is not one. */
export function cleanVotes(ideas: readonly Idea[], playerId: string, votes: unknown, max: number): number[] | null {
  if (!Array.isArray(votes) || votes.length === 0 || votes.length > max) return null;
  const allowed = new Set(votableIdeas(ideas, playerId).map((i) => i.id));
  if (!votes.every((v) => Number.isInteger(v) && allowed.has(v))) return null;
  if (new Set(votes).size !== votes.length) return null;
  return votes as number[];
}

/** Ideas with their number of votes, most voted first, ties in arrival order. */
export function rankIdeas(ideas: readonly Idea[], votes: ReadonlyMap<string, readonly number[]>): RankedIdea[] {
  const counts = new Map<number, number>();
  for (const list of votes.values()) for (const id of list) counts.set(id, (counts.get(id) ?? 0) + 1);
  return ideas.map((i) => ({ ...i, votes: counts.get(i.id) ?? 0 })).sort((a, b) => b.votes - a.votes || a.id - b.id);
}
