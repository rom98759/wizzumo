/** A run of right answers is shown from this many in a row on the TV (the phone says it from 2). */
export const FLAME_FROM = 3;

/** The flame of a run of right answers: drawn, sized by the text around it. */
export function Flame({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
      <path d="M12 2c.6 3.2-1.2 5-2.7 6.6C7.6 10.4 6 12.2 6 15a6 6 0 0 0 12 0c0-2.7-1.3-4.6-2.6-6-.2 1.6-.9 2.7-2 3.2.6-3.6-.2-7.4-1.4-10.2Z" />
    </svg>
  );
}
