/**
 * Leaderboard rows slide from where they were. The reveal screen sits between two leaderboards, so there are
 * no previous DOM rects to measure: each row starts `delta` rows lower (it climbed) or higher, then settles.
 */
export function flip(rows: HTMLElement[], rowPitchPx: number, durationMs = 700, delayMs = 300): void {
  for (const el of rows) {
    const delta = Number(el.dataset.delta ?? 0);
    if (!delta) continue;
    el.animate(
      [{ transform: `translateY(${delta * rowPitchPx}px)` }, { transform: 'translateY(0)' }],
      { duration: durationMs, delay: delayMs, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
    );
  }
}
