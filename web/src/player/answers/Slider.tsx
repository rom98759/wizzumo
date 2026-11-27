import { useState } from 'react';
import { t } from '../../i18n/fr.ts';
import { snapSlider } from '../answer.ts';
import s from './answers.module.css';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 }).format(n);

export function Slider({ min, max, step, unit, busy, onSubmit }: { min: number; max: number; step: number; unit: string; busy: boolean; onSubmit: (v: number) => void }) {
  const [value, setValue] = useState(() => snapSlider((min + max) / 2, min, max, step));
  return (
    <>
      <div className={s.grow}>
        <output className={`${s.sliderVal} num`} htmlFor="slider" aria-live="polite">{fmt(value)}</output>
        {unit && <p className={s.sliderUnit}>{unit}</p>}
        <input
          id="slider"
          className={s.range}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={t.answer.sliderLabel}
          onChange={(e) => setValue(snapSlider(Number(e.target.value), min, max, step))}
        />
        <div className={`${s.rangeEnds} num`}><span>{fmt(min)}</span><span>{fmt(max)}</span></div>
      </div>
      <button className="btn btn-primary btn-lg btn-block" type="button" aria-busy={busy} onClick={() => onSubmit(value)}>{t.answer.validate}</button>
    </>
  );
}
