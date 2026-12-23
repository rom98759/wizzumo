/** Longest folder name: it has to fit on a filter button. */
export const FOLDER_MAX = 40;

/** The name as stored, or null when it is empty, too long or not text. */
export function cleanFolder(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/\s+/g, ' ').trim();
  return name && name.length <= FOLDER_MAX ? name : null;
}
