/**
 * Weekly streak with shields and Comeback Quests (docs/product/v2-plan.md §10).
 * The SQL implementation in `supabase/` MUST follow the same rules:
 *
 *  1. Weeks are ISO Mon–Sun in the user's local days. The timeline starts at the week of the first
 *     completed session; earlier weeks never count as missed. Future sessions are ignored.
 *  2. count = completed sessions in the week (not distinct days). target = override for that week's
 *     Monday, else the default target.
 *  3. A finished week is HIT when count >= target: the run grows by 1.
 *  4. A finished week that is not hit, while the run is > 0 (a streak to save):
 *     a. a shield is held, or the server recorded a 'consumed' event for that week → PROTECTED.
 *        The shield is spent; the run is kept but does not grow.
 *     b. otherwise a Comeback Quest opens for the next week, which needs target + 1 (its own target).
 *        - next week count >= target + 1 → missed week becomes REPAIRED (run kept, does not grow)
 *          and the repair week is HIT (run + 1).
 *        - next week finished below target + 1 → missed week stays MISSED, run resets to 0, and the
 *          repair week is then evaluated as a normal week (it can be hit and start a new run at 1,
 *          but if it is missed the run is already 0, so no shield and no new quest).
 *     A finished miss while the run is 0 is just MISSED: no shield is spent, no quest opens.
 *  5. The current (in-progress) week never breaks the streak: it adds 1 only once its count reaches
 *     its requirement (target, or target + 1 when it is a repair week); until then it is IN_PROGRESS.
 *  6. current = the run after the last finished week, +1 if the current week is already hit.
 *     best = the highest run reached anywhere on the timeline.
 *  7. Shields: 'bought' events add one shield from their week on (max 2 held). 'consumed' events are
 *     server truth: a consumed event for a finished week always spends one shield (even if late-synced
 *     sessions make the week hit). For weeks the server has not processed yet (no consumed event), the
 *     client simulates the consumption with rule 4a. Events after the current week are ignored.
 */
import { addDays, isoWeekday, startOfIsoWeekDay, toLocalDay, type DayKey } from '@/core/dates';
import type { ProgressSession, ToDay } from '@/features/progress/services/stats';

export const MAX_SHIELDS = 2;

export type ShieldEvent = { weekStart: DayKey; kind: 'bought' | 'consumed' };
export type WeekState = 'hit' | 'protected' | 'repaired' | 'missed' | 'in_progress';
export type StreakWeek = { weekStart: DayKey; count: number; target: number; state: WeekState };
export type Comeback = { missedWeek: DayKey; needed: number; done: number; daysLeft: number };

export type WeeklyStreakInput = {
  sessions: readonly Pick<ProgressSession, 'status' | 'startedAt'>[];
  target: number;
  /** Target per week Monday, for weeks where it differed from `target`. */
  targetOverrides?: Readonly<Record<DayKey, number>>;
  shieldEvents?: readonly ShieldEvent[];
  today: DayKey;
  toDay?: ToDay;
};

export type WeeklyStreak = {
  current: number;
  best: number;
  weeks: StreakWeek[];
  comeback: Comeback | null;
  shieldsHeld: number;
};

export function computeWeeklyStreak({
  sessions,
  target,
  targetOverrides = {},
  shieldEvents = [],
  today,
  toDay = toLocalDay,
}: WeeklyStreakInput): WeeklyStreak {
  const thisWeek = startOfIsoWeekDay(today);
  const counts = new Map<DayKey, number>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const day = toDay(s.startedAt);
    if (day > today) continue;
    const week = startOfIsoWeekDay(day);
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }

  const bought = shieldEvents.filter((e) => e.kind === 'bought' && e.weekStart <= thisWeek).map((e) => e.weekStart).sort();
  const consumed = new Set(shieldEvents.filter((e) => e.kind === 'consumed').map((e) => e.weekStart));
  const firstWeek = [...counts.keys()].sort()[0] ?? thisWeek;

  let held = 0;
  let boughtIndex = 0;
  const takeBought = (upTo: DayKey) => {
    while (boughtIndex < bought.length && bought[boughtIndex] <= upTo) {
      held = Math.min(MAX_SHIELDS, held + 1);
      boughtIndex++;
    }
  };

  const weeks: StreakWeek[] = [];
  let run = 0;
  let best = 0;
  let pendingRepair: StreakWeek | null = null;
  let comeback: Comeback | null = null;

  for (let week = firstWeek; week <= thisWeek; week = addDays(week, 7)) {
    takeBought(week);
    const count = counts.get(week) ?? 0;
    const weekTarget = targetOverrides[week] ?? target;
    const row: StreakWeek = { weekStart: week, count, target: weekTarget, state: 'missed' };
    weeks.push(row);
    const repairing = pendingRepair;
    pendingRepair = null;
    const needed = repairing ? weekTarget + 1 : weekTarget;

    if (week === thisWeek) {
      if (count >= needed) {
        if (repairing) repairing.state = 'repaired';
        row.state = 'hit';
        run++;
      } else {
        row.state = 'in_progress';
        if (repairing) comeback = { missedWeek: repairing.weekStart, needed, done: count, daysLeft: 7 - isoWeekday(today) };
      }
      best = Math.max(best, run);
      break;
    }

    if (consumed.has(week)) held = Math.max(0, held - 1);
    if (count >= needed) {
      if (repairing) repairing.state = 'repaired';
      row.state = 'hit';
      run++;
    } else if (repairing) {
      // Failed quest: the streak resets, then this week is judged as a normal week.
      run = 0;
      if (count >= weekTarget) {
        row.state = 'hit';
        run = 1;
      }
    } else if (consumed.has(week)) {
      row.state = 'protected';
    } else if (run > 0 && held > 0) {
      held--;
      row.state = 'protected';
    } else if (run > 0) {
      pendingRepair = row;
    }
    best = Math.max(best, run);
  }

  takeBought(thisWeek);
  return { current: run, best, weeks, comeback, shieldsHeld: held };
}
