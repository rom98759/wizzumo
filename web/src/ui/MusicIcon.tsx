/** Two notes, crossed out when the music is off. */
export function MusicIcon({ off, size = 20 }: { off: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
      {off && <path d="m3 3 18 18" />}
    </svg>
  );
}

/** Play-to-the-end arrow: the next track. */
export function SkipIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 4l10 8-10 8z" />
      <path d="M19 5v14" />
    </svg>
  );
}
