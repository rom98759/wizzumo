import type { CSSProperties, ReactNode } from 'react';
import type { PinBoard } from '../../../../shared/quiz.ts';
import { boardRatio, boardSrc } from '../../../../shared/pin.ts';
import s from './screens.module.css';

/**
 * The map or photo of a pin question, as big as its slot allows while keeping its shape.
 * Children are laid over it in % of its size (pins, target, circle).
 */
export function Board({ board, children, className, fill }: { board: PinBoard; children?: ReactNode; className?: string; fill?: boolean }) {
  return (
    <div className={`${s.boardSlot} ${className ?? ''}`} data-fill={fill || undefined}>
      <div className={s.boardFrame} style={{ '--ratio': boardRatio(board) } as CSSProperties}>
        <img className={s.boardImg} src={boardSrc(board)} alt="" draggable={false} />
        {children}
      </div>
    </div>
  );
}

/** An SVG laid over the board whose units are % of its height, so circles stay round on any board. */
export function BoardSvg({ board, children }: { board: PinBoard; children: ReactNode }) {
  const w = boardRatio(board) * 100;
  return (
    <svg className={s.boardSvg} viewBox={`0 0 ${w} 100`} aria-hidden="true">
      {children}
    </svg>
  );
}
