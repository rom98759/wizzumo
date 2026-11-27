import { useId, type InputHTMLAttributes } from 'react';
import s from './field.module.css';

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; help?: string; error?: string | undefined };

export function Field({ label, help, error, className, ...input }: Props) {
  const id = useId();
  const describedBy = error ? `${id}-err` : help ? `${id}-help` : undefined;
  return (
    <div className={`${s.field} ${error ? s.bad : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={describedBy} className={className} {...input} />
      {error ? (
        <span className={s.err} id={`${id}-err`} role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </span>
      ) : (
        help && <span className={s.help} id={`${id}-help`}>{help}</span>
      )}
    </div>
  );
}
