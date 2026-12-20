import { useState } from 'react';
import { FIT, fitLevel, longest } from '../../ui/fit.ts';
import { t } from '../../i18n/fr.ts';
import { Shape, tileVars } from '../../ui/Shape.tsx';
import { toggleChoice } from '../answer.ts';
import s from './answers.module.css';

/** Quiz, poll and true/false. Single choice sends on tap; multi toggles then needs "Valider". */
export function Tiles({ options, multi, compact, trueFalse, busy, onSubmit }: {
  options: readonly string[];
  multi: boolean;
  compact: boolean;
  trueFalse?: boolean;
  busy: boolean;
  onSubmit: (choices: number[]) => void;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const pick = (i: number) => {
    if (busy) return;
    if (!multi) {
      setSelected([i]);
      return onSubmit([i]);
    }
    setSelected((cur) => toggleChoice(cur, i, true));
  };
  return (
    <>
      <div data-bleed data-fit={compact && !trueFalse ? 0 : fitLevel(longest(options), FIT.phoneAnswers)} className={`${s.tiles} ${trueFalse ? s.tf : ''} ${compact ? s.compact : ''}`}>
        {options.map((label, i) => (
          <button
            key={i}
            type="button"
            className={`${s.tile} ${multi ? s.multi : ''}`}
            style={tileVars(i)}
            data-tile="pad"
            aria-pressed={selected.includes(i)}
            aria-label={compact ? label : undefined}
            disabled={busy && !multi}
            onClick={() => pick(i)}
          >
            <Shape index={i} className={s.shape} />
            {(!compact || trueFalse) && <span>{label}</span>}
          </button>
        ))}
      </div>
      {multi && (
        <button className={s.go} type="button" disabled={selected.length === 0} aria-busy={busy} onClick={() => onSubmit(selected)}>
          {t.answer.validateMany(selected.length)}
        </button>
      )}
    </>
  );
}
