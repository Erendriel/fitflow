/** Monday 00:00 local time of the ISO week containing `d`. */
export function startOfIsoWeek(d: Date): Date {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7; // getDay: Sunday = 0
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

/**
 * The first session by position not completed this week. When all are done the week is
 * complete and the plan starts over, so the first session is suggested again.
 */
export function nextSession<S extends { id: string; position: number }>(
  sessions: readonly S[],
  completedPlanSessionIds: ReadonlySet<string>,
): { session: S; weekComplete: boolean } | null {
  const ordered = [...sessions].sort((a, b) => a.position - b.position);
  if (!ordered.length) return null;
  const next = ordered.find((s) => !completedPlanSessionIds.has(s.id));
  return next ? { session: next, weekComplete: false } : { session: ordered[0], weekComplete: true };
}
