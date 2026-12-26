/** Dates saisies (miroir de `dates.ts` de l'API). Conakry est en UTC+0. */
import {
  EARLIEST_BUSINESS_DATE,
  FUTURE_TOLERANCE_DAYS,
  MAX_EXPIRY_YEARS,
  MessageCode,
  type MessageCodeValue,
} from "./rules";

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;
const EARLIEST = Date.parse(EARLIEST_BUSINESS_DATE);
const LATEST_FILTER = Date.UTC(2100, 11, 31, 23, 59, 59);

/** Lit « AAAA-MM-JJ » : le jour doit exister (pas de 31 février). */
function parseDay(text: string): number | null {
  const match = DAY.exec(text);
  if (match === null) return null;
  const [, year, month, day] = match;
  const time = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const date = new Date(time);
  const valid =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
  return valid ? time : null;
}

function startOfDay(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/** Date d'une opération : réelle, pas avant 2020-01-01, au plus demain (horloge de téléphone). */
export function checkBusinessDate(
  value: string,
  now: Date = new Date(),
): MessageCodeValue | null {
  const moment = parseDay(value);
  if (moment === null) return MessageCode.dateInvalid;
  if (moment < EARLIEST) return MessageCode.dateTooOld;
  return moment >= startOfDay(now) + (FUTURE_TOLERANCE_DAYS + 1) * DAY_MS
    ? MessageCode.dateFuture
    : null;
}

/** Date d'un filtre de liste : réelle, entre 2020-01-01 et 2100-12-31, le futur est permis. */
export function checkFilterDate(value: string): MessageCodeValue | null {
  const moment = parseDay(value);
  if (moment === null) return MessageCode.dateInvalid;
  if (moment < EARLIEST) return MessageCode.dateTooOld;
  return moment > LATEST_FILTER ? MessageCode.dateRange : null;
}

/** Date de péremption : réelle, pas avant 2020-01-01, dans 10 ans au plus. */
export function checkExpiryDate(
  value: string,
  now: Date = new Date(),
): MessageCodeValue | null {
  const moment = parseDay(value);
  if (moment === null) return MessageCode.dateInvalid;
  if (moment < EARLIEST) return MessageCode.dateTooOld;
  const limit = new Date(startOfDay(now));
  limit.setUTCFullYear(limit.getUTCFullYear() + MAX_EXPIRY_YEARS);
  return moment > limit.getTime() ? MessageCode.dateRange : null;
}

/** Une période de filtre : « du » ne vient pas après « au ». */
export function isOrderedPeriod(from: string, to: string): boolean {
  const start = parseDay(from);
  const end = parseDay(to);
  return start === null || end === null || start <= end;
}
