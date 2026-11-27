import { useState } from 'react';
import { t } from '../../i18n/fr.ts';
import { moveItem } from '../answer.ts';
import s from './answers.module.css';

export function Order({ items, busy, onSubmit }: { items: readonly string[]; busy: boolean; onSubmit: (order: number[]) => void }) {
  const [order, setOrder] = useState(() => items.map((_, i) => i));
  const move = (pos: number, dir: -1 | 1) => setOrder((o) => moveItem(o, pos, dir));
  return (
    <>
      <ol className={s.order} aria-label={t.answer.orderLabel}>
        {order.map((item, pos) => (
          <li key={item}>
            <span className={`${s.n} num`}>{pos + 1}</span>
            <span>{items[item]}</span>
            <button className={s.iconBtn} type="button" disabled={pos === 0} aria-label={t.answer.up(items[item]!)} onClick={() => move(pos, -1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>
            </button>
            <button className={s.iconBtn} type="button" disabled={pos === order.length - 1} aria-label={t.answer.down(items[item]!)} onClick={() => move(pos, 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </li>
        ))}
      </ol>
      <button className={`btn btn-primary btn-lg btn-block ${s.push}`} type="button" aria-busy={busy} onClick={() => onSubmit(order)}>{t.answer.validateOrder}</button>
    </>
  );
}
