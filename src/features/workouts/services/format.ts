/** "45 s", "2 min", "1 min 30 s". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

/** Sets and work per set: "3 × 12 reps", "3 × 30 s", or "20 min" for a single timed block. */
export function prescription(e: { sets: number; reps: number | null; seconds: number | null }): string {
  if (e.reps != null) return `${e.sets} × ${e.reps} reps`;
  const work = formatDuration(e.seconds ?? 0);
  return e.sets === 1 ? work : `${e.sets} × ${work}`;
}
