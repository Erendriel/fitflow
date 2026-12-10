import type { StoredSession } from '@/infrastructure/repositories/session-repository';

import type { ToDay } from './stats';

/** Calendar day in a named IANA zone, so tests don't depend on the machine's time zone. */
export const dayIn =
  (timeZone: string): ToDay =>
  (iso) =>
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

export const NY = dayIn('America/New_York');

let n = 0;
export function session(startedAt: string, over: Partial<StoredSession> = {}): StoredSession {
  n++;
  return {
    id: `s${n}`,
    planSessionId: null,
    name: 'Full body',
    status: 'completed',
    startedAt,
    endedAt: startedAt,
    activeSeconds: 1800,
    ...over,
  };
}

/** One completed session at 12:00 UTC (07:00/08:00 in New York) on each given day. */
export const onDays = (...days: string[]) => days.map((d) => session(`${d}T12:00:00.000Z`));
