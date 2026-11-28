/** The game opens in its own tab, so the admin or the editor stays where it was; a blocked pop-up uses this tab. */
export function openGame(path: string): void {
  const tab = window.open(path, '_blank');
  if (!tab) location.assign(path);
}
