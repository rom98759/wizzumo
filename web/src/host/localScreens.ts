/**
 * TV pages (/host) waiting for a game in this very browser. The launch dialog leaves them out:
 * "Sur la TV ABCD" must mean another device, not a forgotten tab of the same computer.
 */
const KEY = 'kl:local-screens';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function localScreens(storage: Store): string[] {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function save(storage: Store, labels: string[]): void {
  try {
    storage.setItem(KEY, JSON.stringify(labels));
  } catch {
    // storage disabled: the dialog simply lists every waiting TV
  }
}

export function rememberLocalScreen(storage: Store, label: string): void {
  const known = localScreens(storage);
  if (!known.includes(label)) save(storage, [...known, label]);
}
export const forgetLocalScreen = (storage: Store, label: string) => save(storage, localScreens(storage).filter((l) => l !== label));
export const otherScreens = (labels: string[], storage: Store) => labels.filter((l) => !localScreens(storage).includes(l));
