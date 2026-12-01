import { useState } from 'react';
import { ANIMALS, FACES, HATS, MONSTERS, NECKS, encodeDressed, parseDressed, randomDressed, type Dressed } from '../../../shared/dressed.ts';
import { tp } from '../i18n/parts.ts';
import { Avatar } from '../ui/Avatar.tsx';
import s from './player.module.css';

type Tab = 'animals' | 'monsters' | 'hats' | 'faces' | 'necks';
type Kind = 'base' | 'hat' | 'face' | 'neck';
const TABS: { id: Tab; kind: Kind; parts: readonly string[]; optional: boolean }[] = [
  { id: 'animals', kind: 'base', parts: ANIMALS, optional: false },
  { id: 'monsters', kind: 'base', parts: MONSTERS, optional: false },
  { id: 'hats', kind: 'hat', parts: HATS, optional: true },
  { id: 'faces', kind: 'face', parts: FACES, optional: true },
  { id: 'necks', kind: 'neck', parts: NECKS, optional: true },
];

const getPart = (d: Dressed, kind: Kind): string | null => (kind === 'base' ? d.base : kind === 'hat' ? d.hat : kind === 'face' ? d.face : d.neck);
const setPart = (d: Dressed, kind: Kind, id: string | null): Dressed =>
  kind === 'base' ? { ...d, base: id! } : kind === 'hat' ? { ...d, hat: id } : kind === 'face' ? { ...d, face: id } : { ...d, neck: id };

/** Random, colour disc on/off, then one tab per kind of part. Loaded on demand (see LazyPartsPicker). */
export default function PartsPicker({ avatar, locked, onAvatar }: { avatar: string; locked: boolean; onAvatar: (a: string) => void }) {
  const [tab, setTab] = useState<Tab>('animals');
  const look = parseDressed(avatar);
  // starting from a drawing or an old emoji, the first part chosen begins a bare animal
  const from: Dressed = look ?? { ...randomDressed(), hat: null, face: null, neck: null, disc: true };
  const current = TABS.find((x) => x.id === tab)!;
  const picked = look ? getPart(look, current.kind) : null;
  const commit = (d: Dressed) => onAvatar(encodeDressed(d));
  // each tile shows the part on the animal the player has now
  const model = look?.base ?? from.base;
  const tile = (id: string) => encodeDressed({ base: current.kind === 'base' ? id : model, hat: current.kind === 'hat' ? id : null, face: current.kind === 'face' ? id : null, neck: current.kind === 'neck' ? id : null, disc: false });

  return (
    <>
      <div className={s.pickBar}>
        <button className={`btn btn-secondary ${s.randomBtn}`} type="button" disabled={locked} onClick={() => commit({ ...randomDressed(), disc: look?.disc ?? true })}>{tp.random}</button>
        {look && (
          <div className={s.seg} role="group" aria-label={tp.disc}>
            <span className={s.segLabel}>{tp.disc}</span>
            <button type="button" disabled={locked} aria-pressed={look.disc} onClick={() => commit({ ...look, disc: true })}>{tp.discOn}</button>
            <button type="button" disabled={locked} aria-pressed={!look.disc} onClick={() => commit({ ...look, disc: false })}>{tp.discOff}</button>
          </div>
        )}
      </div>
      <div className={s.partTabs} role="tablist" aria-label={tp.tabsLabel}>
        {TABS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={x.id === tab} onClick={() => setTab(x.id)}>{tp.tabs[x.id]}</button>
        ))}
      </div>
      <div className={s.avatars} role="tabpanel">
        {current.optional && (
          <button type="button" className={s.noneTile} disabled={locked || !look} aria-pressed={look !== null && picked === null} onClick={() => look && commit(setPart(look, current.kind, null))}>{tp.none}</button>
        )}
        {current.parts.map((id) => (
          <button key={id} type="button" disabled={locked} aria-pressed={picked === id} aria-label={tp.parts[id] ?? id} onClick={() => commit(setPart(from, current.kind, id))}>
            <span className={s.tile}><Avatar emoji={tile(id)} size="fit" /></span>
          </button>
        ))}
      </div>
    </>
  );
}
