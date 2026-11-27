/**
 * Each trusted proxy appends the address it received the request from, so with N trusted hops the
 * client is the N-th entry from the right. Anything further left was written by the client itself.
 */
export function clientIp(remote: string | undefined, forwardedFor: string | string[] | undefined, hops: number): string {
  const fallback = remote ?? 'unknown';
  if (hops <= 0 || !forwardedFor) return fallback;
  const list = (Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  if (list.length === 0) return fallback;
  return list[Math.max(0, list.length - hops)]!;
}
