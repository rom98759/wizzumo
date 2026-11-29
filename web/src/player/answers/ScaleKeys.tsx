import type { Scale } from '../../../../shared/quiz.ts';
import { scaleValues } from '../../../../shared/scale.ts';
import { t } from '../../i18n/fr.ts';
import s from './answers.module.css';

/** One key per value, sent on touch. 1-5 is a column with the best on top; 0-10 a keypad, its end words underneath. */
export function ScaleKeys({ scale, low, high, busy, onSubmit }: { scale: Scale; low: string; high: string; busy: boolean; onSubmit: (value: number) => void }) {
  const values = scaleValues(scale);
  const column = scale === '1-5';
  const shown = column ? [...values].reverse() : values;
  const word = (v: number) => (v === values[0] ? low : v === values[values.length - 1] ? high : '');
  return (
    <div className={s.grow}>
      <div className={column ? s.scaleColumn : s.scalePad} role="group" aria-label={t.answer.scaleLabel(values[0]!, values[values.length - 1]!)}>
        {shown.map((v) => (
          <button key={v} type="button" className={s.scaleKey} disabled={busy} onClick={() => onSubmit(v)} aria-label={word(v) ? `${v}, ${word(v)}` : String(v)}>
            <b className="num">{v}</b>
            {column && word(v) && <span>{word(v)}</span>}
          </button>
        ))}
      </div>
      {!column && (low || high) && (
        <p className={s.scaleEnds}>
          {low && <span>{t.answer.scaleEnd(values[0]!, low)}</span>}
          {high && <span>{t.answer.scaleEnd(values[values.length - 1]!, high)}</span>}
        </p>
      )}
    </div>
  );
}
