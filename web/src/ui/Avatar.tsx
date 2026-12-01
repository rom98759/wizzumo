import type { CSSProperties } from 'react';
import { DOODLE_PAPER, doodlePaths, parseDoodle } from '../../../shared/doodle.ts';
import { dressedLayers, dressedSrc, parseDressed } from '../../../shared/dressed.ts';
import s from './avatar.module.css';

/**
 * A dressed-up animal, an emoji or a finger drawing. With `color` it sits on the player's colour (a disc behind
 * a dressed animal that asks for one or behind an emoji, a ring around a drawing, which always keeps its own
 * paper so every ink stays readable).
 */
export function Avatar({ emoji, size = 'md', color }: { emoji: string; size?: 'sm' | 'md' | 'lg' | 'xl' | 'fit'; color?: string | undefined }) {
  const dressed = parseDressed(emoji);
  if (dressed) {
    return (
      <span className={`${s.av} ${s[size]} ${s.dressed}`} style={{ '--who': color } as CSSProperties} aria-hidden="true">
        {dressed.disc && color && <i className={s.plate} />}
        <span className={s.head}>
          {dressedLayers(dressed).map((l) => (
            <img key={l.cp} src={dressedSrc(l.cp)} alt="" draggable={false} decoding="async" style={{ left: `${l.left}%`, top: `${l.top}%`, width: `${l.width}%`, transform: l.rotate ? `rotate(${l.rotate}deg)` : undefined }} />
          ))}
        </span>
      </span>
    );
  }
  const doodle = parseDoodle(emoji);
  const style = { '--who': color, '--paper': DOODLE_PAPER } as CSSProperties;
  return (
    <span className={`${s.av} ${s[size]} ${color ? s.disc : ''} ${doodle ? s.drawn : ''}`} style={style} aria-hidden="true">
      {doodle ? (
        <svg viewBox="0 0 64 64" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
          {doodlePaths(doodle).map((p, i) => (
            <path key={i} d={p.d} stroke={p.color} />
          ))}
        </svg>
      ) : (
        emoji
      )}
    </span>
  );
}
