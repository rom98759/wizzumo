import { t } from '../i18n/fr.ts';
import { ta } from '../i18n/frAdmin.ts';
import { api } from '../net/api.ts';
import { launchPath, type LaunchOptions } from '../router.ts';
import { launchSettings } from './launch.ts';

/** The game opens in its own tab, so the admin or the editor stays where it was; a blocked pop-up uses this tab. */
export function openGame(path: string): void {
  const tab = window.open(path, '_blank');
  if (!tab) location.assign(path);
}

/**
 * Starts `quizId` here (new tab) or on a waiting TV, in which case this device becomes its remote.
 * Returns an error message to show, or null once on its way.
 */
export async function startGame(quizId: string, o: LaunchOptions, join: string | null, screen: string | null): Promise<string | null> {
  if (!screen) {
    openGame(launchPath(quizId, o, join));
    return null;
  }
  const r = await api.launchOnScreen(screen, { quizId, settings: launchSettings(o), ...(join ? { joinBase: join } : {}) });
  if (!r.ok) return r.status === 404 ? t.launch.screenGone : r.status === 0 ? ta.admin.networkError : ta.admin.actionFailed;
  location.assign(r.data.remotePath);
  return null;
}
