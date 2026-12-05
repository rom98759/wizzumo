import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { QuestionType } from '../../../shared/quiz.ts';
import { t } from '../i18n/fr.ts';
import { TypeGlyph } from './TypeGlyph.tsx';
import { TYPE_GROUPS, TYPE_ORDER, gridMove } from './sidePanel.ts';
import s from './picker.module.css';

const GAP = 12;
const TOP = 72;
const WIDE = 540;

type Place = { style: CSSProperties; columns: 3 | 4 };

/**
 * The type grid. With a `value` it is the "Type de question" menu; with `null` its trigger is the « + Diapo » button.
 * It opens beside the trigger, over the stage (`side` is the way it opens), grouped like the types themselves.
 */
export function TypePicker({ value, onPick, side }: { value: QuestionType | null; onPick: (type: QuestionType) => void; side: 'left' | 'right' }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [focused, setFocused] = useState<QuestionType>(value ?? 'quiz');
  const trigger = useRef<HTMLButtonElement>(null);
  const flyout = useRef<HTMLDivElement>(null);
  const open = place !== null;

  const show = () => {
    const r = trigger.current!.getBoundingClientRect();
    const room = side === 'left' ? r.left - GAP - 16 : window.innerWidth - r.right - GAP - 16;
    const width = Math.max(300, Math.min(640, room));
    const style: CSSProperties = side === 'left' ? { right: window.innerWidth - r.left + GAP, top: TOP, width } : { left: r.right + GAP, bottom: 16, width };
    setFocused(value ?? 'quiz');
    setPlace({ style, columns: width >= WIDE ? 4 : 3 });
  };
  const close = (back: boolean) => {
    setPlace(null);
    if (back) trigger.current?.focus();
  };
  const pick = (type: QuestionType) => {
    close(true);
    onPick(type);
  };

  // focus goes into the grid when it opens, so the keyboard works at once
  useEffect(() => {
    if (open) flyout.current?.querySelector<HTMLElement>('[data-type][tabindex="0"]')?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const el = e.target as Node;
      if (!flyout.current?.contains(el) && !trigger.current?.contains(el)) close(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  });

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      return close(true);
    }
    const next = TYPE_ORDER[gridMove(TYPE_ORDER.indexOf(focused), e.key, place?.columns ?? 3, TYPE_ORDER.length)]!;
    if (next === focused) return;
    e.preventDefault();
    setFocused(next);
    requestAnimationFrame(() => flyout.current?.querySelector<HTMLElement>(`[data-type="${next}"]`)?.focus());
  };

  return (
    <>
      {value === null ? (
        <button ref={trigger} className={`btn btn-secondary btn-sm ${s.add}`} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={t.editor.addSlideOf} onClick={() => (open ? close(false) : show())}>
          + {t.editor.addSlide}
        </button>
      ) : (
        <div className={s.field}>
          <span className={s.label} id="type-picker-label">{t.editor.typeLabel}</span>
          <button ref={trigger} className={s.trigger} type="button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby="type-picker-label type-picker-value" onClick={() => (open ? close(false) : show())}>
            <span className={s.triggerGlyph}><TypeGlyph type={value} /></span>
            <span id="type-picker-value" className={s.triggerName}>{t.editor.types[value]}</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </button>
        </div>
      )}
      {place && (
        <div ref={flyout} className={s.flyout} style={place.style} role="listbox" aria-label={t.editor.typeLabel} onKeyDown={onKey}>
          {TYPE_GROUPS.map((g) => (
            <section key={g.id} className={s.group}>
              <h3 className={s.groupTitle}>{t.editor.typeGroups[g.id]}</h3>
              <div className={s.cards} style={{ gridTemplateColumns: `repeat(${place.columns}, minmax(0, 1fr))` }}>
                {g.types.map((type) => (
                  <button
                    key={type}
                    className={s.card}
                    type="button"
                    role="option"
                    data-type={type}
                    aria-selected={type === value}
                    tabIndex={type === focused ? 0 : -1}
                    onClick={() => pick(type)}
                    onFocus={() => setFocused(type)}
                    onMouseEnter={() => setFocused(type)}
                  >
                    <TypeGlyph type={type} />
                    <span>{t.editor.types[type]}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <p className={s.help}>{t.editor.typeHelp[focused]}</p>
        </div>
      )}
    </>
  );
}
