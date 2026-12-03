/** Une opération qui attend depuis plus de 24 h doit alerter (SYN-08). */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export function isStale(occurredAt: string, now: Date): boolean {
  const at = new Date(occurredAt).getTime();
  return !Number.isNaN(at) && now.getTime() - at > STALE_AFTER_MS;
}
