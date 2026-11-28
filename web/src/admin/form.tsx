import { useId, type ReactNode } from 'react';
import s from './editor.module.css';

/** Label above, then help or error (icon + text) under the control, linked by aria-describedby. */
function Frame({ id, label, help, error, children, hideLabel }: { id: string; label: string; help?: string | undefined; error?: string | undefined; children: ReactNode; hideLabel?: boolean }) {
  return (
    <div className={`${s.field} ${error ? s.bad : ''}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : s.label}>{label}</label>
      {children}
      {error ? (
        <span className={s.err} id={`${id}-d`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </span>
      ) : (
        help && <span className={s.help} id={`${id}-d`}>{help}</span>
      )}
    </div>
  );
}

/** `name` is the validator path of the value (e.g. `questions.2.options.1`), used to know which fields were touched. */
type Base = { label: string; help?: string | undefined; error?: string | undefined; hideLabel?: boolean; name?: string };

export function TextField({ value, onChange, multiline, big, maxLength, placeholder, name, ...f }: Base & {
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  big?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const id = useId();
  const common = {
    id,
    name,
    value,
    maxLength,
    placeholder,
    'aria-invalid': !!f.error,
    'aria-describedby': f.error || f.help ? `${id}-d` : undefined,
    className: `${s.input} ${big ? s.big : ''}`,
  };
  return (
    <Frame id={id} {...f}>
      {multiline ? (
        <textarea {...common} rows={big ? 2 : 4} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} type="text" onChange={(e) => onChange(e.target.value)} />
      )}
    </Frame>
  );
}

/** Empty input is kept as NaN so the validator reports the missing number under the field. */
export function NumberField({ value, onChange, min, max, step, name, ...f }: Base & { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number | 'any' }) {
  const id = useId();
  return (
    <Frame id={id} {...f}>
      <input
        id={id}
        name={name}
        className={`${s.input} num`}
        type="number"
        inputMode="decimal"
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        step={step ?? 'any'}
        aria-invalid={!!f.error}
        aria-describedby={f.error || f.help ? `${id}-d` : undefined}
        onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
      />
    </Frame>
  );
}

export function SelectField<V extends string>({ value, onChange, options, ...f }: Base & { value: V; onChange: (v: V) => void; options: readonly { value: V; label: string }[] }) {
  const id = useId();
  return (
    <Frame id={id} {...f}>
      <select id={id} className={s.input} value={value} onChange={(e) => onChange(e.target.value as V)} aria-describedby={f.help ? `${id}-d` : undefined}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Frame>
  );
}

export function Check({ label, checked, onChange, help }: { label: string; checked: boolean; onChange: (v: boolean) => void; help?: string }) {
  const id = useId();
  return (
    <div className={s.check}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={help ? `${id}-d` : undefined} />
      <label htmlFor={id}>{label}</label>
      {help && <span className={s.help} id={`${id}-d`}>{help}</span>}
    </div>
  );
}
