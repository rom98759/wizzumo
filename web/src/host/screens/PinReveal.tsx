import { useEffect, useState, type CSSProperties } from 'react';
import type { PlayerEntry, Reveal } from '../../../../shared/protocol.ts';
import type { PinBoard } from '../../../../shared/quiz.ts';
import { boardRatio, radiusOnBoard } from '../../../../shared/pin.ts';
import { t } from '../../i18n/fr.ts';
import { Avatar } from '../../ui/Avatar.tsx';
import { pinStepMs, revealDelayMs } from '../reveal.ts';
import { Board, BoardSvg } from './Board.tsx';
import s from './screens.module.css';

type PinReveal = Extract<Reveal, { kind: 'pin' }>;
const LIST_SHOWN = 6;

/** Pins drop farthest first, each tied to the answer with its distance; the closest lands last, then the circle and the place. */
export function PinRevealView({ board, reveal, players }: { board: PinBoard; reveal: PinReveal; players: PlayerEntry[] }) {
  const total = reveal.pins.length;
  const [dropped, setDropped] = useState(0);
  useEffect(() => {
    // reduced motion: everything at once
    if (revealDelayMs() === 0) return setDropped(total);
    setDropped(0);
    if (total === 0) return;
    const step = pinStepMs(total);
    let n = 0;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      n += 1;
      setDropped(n);
      if (n < total) id = setTimeout(tick, step);
    };
    id = setTimeout(tick, step);
    return () => clearTimeout(id);
  }, [reveal, total]);
  const done = dropped >= total;
  const shown = reveal.pins.slice(0, dropped);
  const last = shown[shown.length - 1];
  const who = (id: string) => players.find((p) => p.id === id);
  const unit = (d: number) => t.tv.pinDistance(d, reveal.unit);
  const w = boardRatio(board) * 100;
  const target = reveal.target;
  if (!target) {
    // an opinion: the pins drop in the order they came, nothing to compare them to
    return (
      <div className={s.pinReveal}>
        <Board board={board}>
          {shown.map((p, i) => (
            <span key={p.playerId} className={s.pinAv} data-last={i === shown.length - 1} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` } as CSSProperties}>
              <Avatar emoji={who(p.playerId)?.avatar ?? '•'} size="sm" />
            </span>
          ))}
        </Board>
        <div className={`${s.pinSide} num`}>
          <p className={s.pinBig}>{total}</p>
          <span className={s.scaleLabel}>{total === 0 ? t.tv.noAnswers : t.tv.pinsIn(total)}</span>
        </div>
      </div>
    );
  }
  const tx = target.x * w;
  const ty = target.y * 100;
  return (
    <div className={s.pinReveal}>
      <Board board={board}>
        <BoardSvg board={board}>
          {done && <circle className={s.pinZone} cx={tx} cy={ty} r={radiusOnBoard(board, reveal.radius) * 100} />}
          {shown.map((p) => <line key={p.playerId} className={s.pinTie} x1={p.x * w} y1={p.y * 100} x2={tx} y2={ty} />)}
          <circle className={s.pinTarget} cx={tx} cy={ty} r={1.4} />
        </BoardSvg>
        {shown.map((p, i) => {
          const pl = who(p.playerId);
          return (
            <span key={p.playerId} className={s.pinAv} data-last={i === shown.length - 1} data-win={done && i === total - 1} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` } as CSSProperties}>
              <Avatar emoji={pl?.avatar ?? '•'} size="sm" />
            </span>
          );
        })}
      </Board>
      <div className={`${s.pinSide} num`}>
        {done ? (
          <>
            <span className={s.scaleLabel}>{t.tv.pinAnswer}</span>
            <p className={s.pinPlace}>{reveal.label || t.tv.pinHere}</p>
            {last ? (
              <p className={s.pinWin}><strong>{who(last.playerId)?.name ?? ''}</strong> {t.tv.pinClosest(unit(last.distance))}</p>
            ) : (
              <p className={s.scaleLine}>{t.tv.noAnswers}</p>
            )}
          </>
        ) : (
          <>
            <span className={s.scaleLabel}>{t.tv.pinLeft(total - dropped)}</span>
            <ol className={s.pinList}>
              {shown.slice(-LIST_SHOWN).map((p) => (
                <li key={p.playerId}><span className={s.ellipsis}>{who(p.playerId)?.name ?? ''}</span><b>{unit(p.distance)}</b></li>
              ))}
            </ol>
            {last && <p className={s.pinBig}>{unit(last.distance)}</p>}
          </>
        )}
      </div>
    </div>
  );
}
