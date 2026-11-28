import { useEffect, useState } from 'react';
import { MODE_KEY, readModePref, resolveMode, toggledPref, type Mode, type ModePref } from './mode.ts';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Light or dark interface: follows the system until the user flips it, then remembers the choice. */
export function useMode(): [Mode, () => void] {
  const [pref, setPref] = useState<ModePref>(() => readModePref(localStorage));
  const [systemDark, setSystemDark] = useState(() => matchMedia(DARK_QUERY).matches);

  useEffect(() => {
    const mq = matchMedia(DARK_QUERY);
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const mode = resolveMode(pref, systemDark);
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  const toggle = () => {
    const next = toggledPref(mode);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // private browsing: the choice lasts for this page only
    }
    setPref(next);
  };
  return [mode, toggle];
}
