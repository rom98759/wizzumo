export type Mode = 'light' | 'dark';
export type ModePref = 'auto' | Mode;

/** Also read by the boot script in index.html, which sets the mode before the first paint. */
export const MODE_KEY = 'kl:mode';

export function readModePref(storage: Pick<Storage, 'getItem'>): ModePref {
  try {
    const v = storage.getItem(MODE_KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export const resolveMode = (pref: ModePref, systemDark: boolean): Mode =>
  pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;

export const toggledPref = (shown: Mode): Mode => (shown === 'dark' ? 'light' : 'dark');
