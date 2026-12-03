export const PERIODS = ["jour", "7j", "mois", "annee"] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "mois";

export function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}

const DAY_MS = 86_400_000;
const day = (date: Date): string => date.toISOString().slice(0, 10);

/** Le premier et le dernier jour de la période (AAAA-MM-JJ, heure de Conakry = heure universelle). */
export function periodDays(period: Period, now: Date): { from: string; to: string } {
  switch (period) {
    case "jour":
      return { from: day(now), to: day(now) };
    case "7j":
      return { from: day(new Date(now.getTime() - 6 * DAY_MS)), to: day(now) };
    case "mois":
      return {
        from: day(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))),
        to: day(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0))),
      };
    case "annee":
      return {
        from: `${now.getUTCFullYear()}-01-01`,
        to: `${now.getUTCFullYear()}-12-31`,
      };
  }
}

/** Aujourd'hui, pour préremplir la date d'une dépense. */
export function today(now: Date = new Date()): string {
  return day(now);
}
