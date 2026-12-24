/** The players' address corrected on this TV, reused by its next games (per browser). */
const KEY = 'kl:joinBase';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const savedJoinBase = (storage: Store): string | undefined => {
  try {
    return storage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

export function rememberJoinBase(storage: Store, base: string | null): void {
  try {
    if (base) storage.setItem(KEY, base);
    else storage.removeItem(KEY);
  } catch {
    // storage disabled: the correction still applies to this game
  }
}

export const spacedCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
/** The address as someone types it: no protocol, no code (typed on the page itself). */
export const displayUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/\?code=\d+$/, '');
