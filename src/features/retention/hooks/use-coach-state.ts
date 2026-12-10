import { toLocalDay, type DayKey } from '@/core/dates';
import { useSession } from '@/features/auth/session-provider';
import { useSessions, useWeeklyTarget } from '@/features/progress';

import { computeMood, pickLine, type CoachId, type Mood } from '../services/mood';
import { computeWeeklyStreak, type WeeklyStreak } from '../services/weekly-streak';
import { useCoachChoice, useShieldEvents } from './use-economy';

export type CoachState = {
  coach: CoachId;
  band: string | null;
  outfit: string | null;
  mood: Mood;
  line: string;
  streak: WeeklyStreak;
  weekCount: number;
  weekTarget: number;
  /** Day the current week's requirement was reached (a fresh hit or a repaired comeback). */
  hitDay: DayKey | null;
  repairedThisWeek: boolean;
};

/**
 * Everything the coach card needs, derived on render from local sessions (works offline).
 * Shield events and the coach choice come from cached server reads; missing ones fall back to defaults.
 */
export function useCoachState(): { data: CoachState | undefined; isPending: boolean } {
  const createdAt = useSession().session?.user.created_at;
  const sessions = useSessions();
  const weekly = useWeeklyTarget();
  const shields = useShieldEvents();
  const choice = useCoachChoice();

  if (!sessions.data || weekly.isPending) return { data: undefined, isPending: true };

  const today = toLocalDay(new Date());
  const target = weekly.target ?? 3;
  const streak = computeWeeklyStreak({ sessions: sessions.data, target, shieldEvents: shields.data, today });
  const current = streak.weeks.at(-1);
  const thisWeek = current && current.weekStart <= today ? current : undefined;
  const weekCount = thisWeek?.count ?? 0;
  const requirement = streak.comeback ? streak.comeback.needed : target;

  const completedDays = sessions.data
    .filter((s) => s.status === 'completed')
    .map((s) => toLocalDay(s.startedAt))
    .sort();
  const weekDays = completedDays.filter((d) => thisWeek && d >= thisWeek.weekStart);
  // The workout that reached the requirement is the requirement-th one of the week.
  const hitDay = weekDays.length >= requirement ? weekDays[requirement - 1] : null;
  // A successful repair flips the missed week (the one before this) to 'repaired'.
  const repairedThisWeek = !!hitDay && streak.weeks.at(-2)?.state === 'repaired';

  const mood = computeMood({
    lastWorkoutDay: completedDays.at(-1) ?? null,
    firstSeenDay: createdAt ? toLocalDay(createdAt) : today,
    today,
    daysPerWeek: target,
    weekCount,
    weekTarget: target,
    recentMilestoneDay: hitDay,
  });
  const coach = choice.data?.coach ?? 'bro';
  // Same line all day for a given mood, so the card doesn't change text on every render.
  const seed = Number(today.replaceAll('-', ''));

  return {
    data: {
      coach,
      band: choice.data?.coach_band ?? null,
      outfit: choice.data?.coach_outfit ?? null,
      mood,
      line: pickLine(coach, mood, seed),
      streak,
      weekCount,
      weekTarget: target,
      hitDay,
      repairedThisWeek,
    },
    isPending: false,
  };
}
