import type { KeyboardEvent } from 'react';
import { issueId } from '../editor.ts';
import c from './canvas.module.css';

/**
 * Text typed straight on the slide: a textarea that grows with its content (a hidden copy of the
 * text sizes the grid cell) and takes the font of the place it sits in.
 */
export function InlineText({ value, onChange, name, label, placeholder, maxLength, error, multiline, readOnly, onEnter, className = '' }: {
  value: string;
  onChange: (v: string) => void;
  name: string;
  label: string;
  placeholder: string;
  maxLength: number;
  error?: string | undefined;
  multiline?: boolean;
  readOnly?: boolean;
  /** a one-line field: what Enter does (the next point of a list) */
  onEnter?: () => void;
  className?: string;
}) {
  if (readOnly) return <span className={`${c.static} ${value ? '' : c.ghost} ${className}`}>{value || placeholder}</span>;
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (multiline || e.key !== 'Enter') return;
    e.preventDefault();
    onEnter?.();
  };
  return (
    <span className={`${c.grow} ${className}`} data-value={`${value || placeholder} `}>
      <textarea
        name={name}
        rows={1}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? issueId(name) : undefined}
        spellCheck
        onKeyDown={onKeyDown}
        onChange={(e) => onChange(multiline ? e.target.value : e.target.value.replace(/\n/g, ' '))}
      />
    </span>
  );
}

/** A number typed on the slide (slider bounds and target); empty stays NaN so the validator flags it. */
export function InlineNumber({ value, onChange, name, label, error, readOnly, className = '' }: {
  value: number;
  onChange: (v: number) => void;
  name: string;
  label: string;
  error?: string | undefined;
  readOnly?: boolean;
  className?: string;
}) {
  const shown = Number.isFinite(value) ? String(value) : '';
  if (readOnly) return <span className={`${c.static} num ${className}`}>{shown || '?'}</span>;
  return (
    <input
      className={`${c.number} num ${className}`}
      style={{ width: `${Math.max(2, shown.length + 1)}ch` }}
      type="number"
      inputMode="decimal"
      step="any"
      name={name}
      value={shown}
      aria-label={label}
      aria-invalid={!!error}
      title={error}
      onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
    />
  );
}
