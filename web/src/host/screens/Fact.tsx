import type { Fact as FactT, PlayerEntry } from '../../../../shared/protocol.ts';
import { factLine } from '../../i18n/fr.ts';
import s from './screens.module.css';

export const nameOf = (players: PlayerEntry[]) => (id: string) => players.find((p) => p.id === id)?.name ?? '?';

/** The signature: one funny line, keyword in the accent colour. */
export function Fact({ facts, players, seed, sub = true, small = false }: { facts: FactT[]; players: PlayerEntry[]; seed: number; sub?: boolean; small?: boolean }) {
  const [first, second] = facts;
  if (!first) return null;
  const line = factLine(first, nameOf(players), seed);
  const next = sub && second ? factLine(second, nameOf(players), seed + 1) : null;
  return (
    <div className={small ? s.factsSmall : s.facts}>
      <p className={s.fact}>{line.before}<mark>{line.highlight}</mark>{line.after}</p>
      {next && <p className={s.factSub}>{next.before + next.highlight + next.after}</p>}
    </div>
  );
}
