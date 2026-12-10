/**
 * Calendar-day helpers on `YYYY-MM-DD` keys. Day arithmetic runs in UTC on the key itself,
 * so DST shifts (23 h / 25 h local days) can never skip or repeat a day.
 */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day (device time zone) of an instant. */
export function toLocalDay(at: string | Date): DayKey {
  const d = typeof at === 'string' ? new Date(at) : at;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const toUtc = (day: DayKey) => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

const fromUtc = (ms: number): DayKey => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

const DAY_MS = 86_400_000;

export const addDays = (day: DayKey, n: number): DayKey => fromUtc(toUtc(day) + n * DAY_MS);

/** Whole days from `a` to `b` (positive when b is later). */
export const daysBetween = (a: DayKey, b: DayKey) => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

/** 0 = Monday … 6 = Sunday (ISO). */
export const isoWeekday = (day: DayKey) => (new Date(toUtc(day)).getUTCDay() + 6) % 7;

/** Monday of the ISO week containing `day`. */
export const startOfIsoWeekDay = (day: DayKey) => addDays(day, -isoWeekday(day));

/** A Date at local noon of `day`, for display formatting only (noon is never skipped by DST). */
export const dayToLocalDate = (day: DayKey) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
