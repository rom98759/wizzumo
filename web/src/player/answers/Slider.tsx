import { useState, type CSSProperties } from 'react';
import { FIT, fitLevel } from '../../ui/fit.ts';
import { t } from '../../i18n/fr.ts';
import { formatValue as fmt, snapSlider } from '../answer.ts';
import s from './answers.module.css';

export function Slider({ min, max, step, unit, busy, onSubmit }: { min: number; max: number; step: number; unit: string; busy: boolean; onSubmit: (v: number) => void }) {
  const [value, setValue] = useState(() => snapSlider((min + max) / 2, min, max, step));
  const set = (v: number) => setValue(snapSlider(v, min, max, step));
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <div className={s.grow}>
      <output className={`${s.sliderVal} num`} data-fit={fitLevel(fmt(value), FIT.number)} htmlFor="slider" aria-live="polite">
        {fmt(value)}
        {unit && <span className={s.sliderUnit}>{unit}</span>}
      </output>
      <div>
        <input
          id="slider"
          className={s.range}
          style={{ '--fill': fill } as CSSProperties}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={t.answer.sliderLabel}
          onChange={(e) => set(Number(e.target.value))}
        />
        <div className={`${s.rangeEnds} num`}><span>{fmt(min)}</span><span>{fmt(max)}</span></div>
      </div>
      {/* fine adjustment without dragging: one step at a time */}
      <div className={s.steps}>
        <button className={`${s.step} num`} type="button" aria-label={t.answer.minusLabel(fmt(step))} disabled={value <= min} onClick={() => set(value - step)}>{t.answer.minus(fmt(step))}</button>
        <button className={`${s.step} num`} type="button" aria-label={t.answer.plusLabel(fmt(step))} disabled={value >= max} onClick={() => set(value + step)}>{t.answer.plus(fmt(step))}</button>
      </div>
      <button className={s.go} type="button" aria-busy={busy} onClick={() => onSubmit(value)}>{t.answer.validate}</button>
    </div>
  );
}
