/** Full screen on the TV page (the browser asks nothing more; Esc or F leaves it). */
export function toggleFullscreen(doc: Document = document): void {
  if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
  else void doc.documentElement.requestFullscreen?.().catch(() => {});
}
