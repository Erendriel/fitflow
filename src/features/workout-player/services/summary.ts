/** "0:45", "12:05", "1:02:30": a countdown/clock face, always with two-digit seconds. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Screen-reader form of formatClock: "1 minute 5 seconds". */
export function spokenClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (!m) return part(s, 'second');
  return s ? `${part(m, 'minute')} ${part(s, 'second')}` : part(m, 'minute');
}

export type Outcome = 'completed' | 'ended_early' | 'cancelled';

export const outcomeLabel: Record<Outcome, string> = {
  completed: 'Completed',
  ended_early: 'Ended early',
  cancelled: 'Cancelled',
};

/** A completed session with any exercise skipped or left undone counts as ended early. */
export function outcomeOf(status: 'completed' | 'cancelled', done: number, total: number): Outcome {
  if (status === 'cancelled') return 'cancelled';
  return done >= total ? 'completed' : 'ended_early';
}

// Encouragement only: no health, calorie or physiological claims.
const MESSAGES = {
  completed: [
    'Workout done. That is how habits are built.',
    'Every set, every rep. Nicely done.',
    'You showed up and finished strong.',
  ],
  mostly: [
    'Most of the work is in the bag. Good session.',
    'Solid effort today. Keep the momentum going.',
  ],
  partial: [
    'Some training beats none. See you next time.',
    'A shorter session still counts. Come back stronger.',
  ],
  cancelled: [
    'Not every day goes to plan. Your next workout is waiting.',
    'Rest up and try again soon.',
  ],
} as const;

/**
 * Picks an encouraging line by outcome and completion ratio. `seed` (the session id)
 * makes the choice stable, so the same summary always shows the same message.
 */
export function motivationalMessage(outcome: Outcome, ratio: number, seed: string): string {
  const pool =
    outcome === 'completed'
      ? MESSAGES.completed
      : outcome === 'cancelled'
        ? MESSAGES.cancelled
        : ratio >= 0.5
          ? MESSAGES.mostly
          : MESSAGES.partial;
  let hash = 0;
  for (const c of seed) hash = (hash * 31 + c.charCodeAt(0)) % 1_000_003;
  return pool[hash % pool.length];
}
