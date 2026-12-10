import { randomUUID } from 'expo-crypto';

export const newId = () => randomUUID();

/** Local calendar day as YYYY-MM-DD (not UTC, so late-night logs land on the right day). */
export function localDay(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
