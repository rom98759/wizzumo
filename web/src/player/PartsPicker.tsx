import { useState } from 'react';
import { ANIMALS, EYES, HATS, ITEMS, MONSTERS, dressedSrc, encodeDressed, parseDressed, randomDressed, type Dressed } from '../../../shared/dressed.ts';
import { tp } from '../i18n/parts.ts';
import s from './player.module.css';

type Tab = 'animals' | 'monsters' | 'hats' | 'eyes' | 'items';
const TABS: { id: Tab; parts: readonly string[]; set: (d: Dressed, cp: string | null) => Dressed; get: (d: Dressed) => string | null; optional: boolean }[] = [
  { id: 'animals', parts: ANIMALS, set: (d, cp) => ({ ...d, base: cp! }), get: (d) => d.base, optional: false },
  { id: 'monsters', parts: MONSTERS, set: (d, cp) => ({ ...d, base: cp! }), get: (d) => d.base, optional: false },
  { id: 'hats', parts: HATS, set: (d, cp) => ({ ...d, hat: cp }), get: (d) => d.hat, optional: true },
  { id: 'eyes', parts: EYES, set: (d, cp) => ({ ...d, eyes: cp }), get: (d) => d.eyes, optional: true },
  { id: 'items', parts: ITEMS, set: (d, cp) => ({ ...d, item: cp }), get: (d) => d.item, optional: true },
];

/** Random, colour disc on/off, then one tab per kind of part. Loaded on demand (see LazyPartsPicker). */
export default function PartsPicker({ avatar, locked, onAvatar }: { avatar: string; locked: boolean; onAvatar: (a: string) => void }) {
  const [tab, setTab] = useState<Tab>('animals');
  const look = parseDressed(avatar);
  // starting from a drawing or an old emoji, the first part chosen begins a bare animal
  const from: Dressed = look ?? { ...randomDressed(), hat: null, eyes: null, item: null, disc: true };
  const current = TABS.find((x) => x.id === tab)!;
  const picked = look ? current.get(look) : null;
  const commit = (d: Dressed) => onAvatar(encodeDressed(d));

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
          <button type="button" className={s.noneTile} disabled={locked || !look} aria-pressed={look !== null && picked === null} onClick={() => look && commit(current.set(look, null))}>{tp.none}</button>
        )}
        {current.parts.map((cp) => (
          <button key={cp} type="button" disabled={locked} aria-pressed={picked === cp} aria-label={tp.parts[cp] ?? cp} onClick={() => commit(current.set(from, cp))}>
            <img src={dressedSrc(cp)} alt="" width="48" height="48" loading="lazy" draggable={false} />
          </button>
        ))}
      </div>
    </>
  );
}
