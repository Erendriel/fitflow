import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toLocalDay, type DayKey } from '@/core/dates';
import { useSession } from '@/features/auth/session-provider';
import type { Physique } from '@/features/coach/services/physique';
import { usePreferences } from '@/features/profile/hooks/use-profile';
import { useSessions, useWeeklyTarget } from '@/features/progress';

import { useMoodPreview } from '../mood-preview';

import {
  computeMood,
  nextMoodChangeAt,
  pickLine,
  type CoachId,
  type Mood,
  type MoodInput,
} from '../services/mood';
import { defaultTrainingDays } from '../services/training-days';
import { computeWeeklyStreak, type WeeklyStreak } from '../services/weekly-streak';
import { useCoachChoice, useShieldEvents } from './use-economy';

export type CoachState = {
  coach: CoachId;
  band: string | null;
  outfit: string | null;
  mood: Mood;
  /** null while the coach is 'gone' (a tombstone). */
  physique: Physique | null;
  missedTrainingDays: number;
  line: string;
  streak: WeeklyStreak;
  weekCount: number;
  weekTarget: number;
  trainingDays: readonly number[];
  /** Day the current week's requirement was reached (a fresh hit or a repaired comeback). */
  hitDay: DayKey | null;
};

/**
 * Everything the coach needs, derived on render from local sessions (works offline). The mood is
 * hour-based, so the hook re-renders itself at the next local hour where the mood would change.
 */
export function useCoachState(): { data: CoachState | undefined; isPending: boolean } {
  const createdAt = useSession().session?.user.created_at;
  const sessions = useSessions();
  const weekly = useWeeklyTarget();
  const prefs = usePreferences();
  const shields = useShieldEvents();
  const choice = useCoachChoice();
  const [now, setNow] = useState(() => new Date());

  const ready = !!sessions.data && !weekly.isPending;
  const today = toLocalDay(now);
  const target = weekly.target ?? 3;
  const picked = prefs.data?.trainingDays;
  const trainingDays = picked && picked.length === target ? picked : defaultTrainingDays(target);

  const streak = ready
    ? computeWeeklyStreak({ sessions: sessions.data ?? [], target, shieldEvents: shields.data, today })
    : null;
  const completedDays = (sessions.data ?? [])
    .filter((s) => s.status === 'completed')
    .map((s) => toLocalDay(s.startedAt))
    .sort();

  const thisWeek = streak?.weeks.at(-1);
  const inWeek = thisWeek ? completedDays.filter((d) => d >= thisWeek.weekStart && d <= today) : [];
  const requirement = streak?.comeback ? streak.comeback.needed : target;
  // The workout that reached the requirement is the requirement-th one of the week.
  const hitDay = inWeek.length >= requirement ? inWeek[requirement - 1] : null;

  const moodInput: Omit<MoodInput, 'now'> = {
    lastWorkoutDay: completedDays.at(-1) ?? null,
    firstSeenDay: createdAt ? toLocalDay(createdAt) : today,
    trainingDays,
    // A successful repair flips the missed week (the one before this) to 'repaired'.
    comebackRepairedRecently: !!hitDay && streak?.weeks.at(-2)?.state === 'repaired',
    streak: streak?.current ?? 0,
  };
  const changeAt = ready ? nextMoodChangeAt(now, moodInput)?.getTime() : undefined;

  useEffect(() => {
    if (changeAt === undefined) return;
    const t = setTimeout(() => setNow(new Date()), Math.max(1000, changeAt - Date.now()));
    return () => clearTimeout(t);
  }, [changeAt]);

  // Timers don't run while the app is suspended: catch up when it comes back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => sub.remove();
  }, []);

  const preview = useMoodPreview((s) => s.preview);
  if (!ready || !streak) return { data: undefined, isPending: true };

  const live = computeMood({ ...moodInput, now });
  const result = __DEV__ && preview ? { ...live, ...preview } : live;
  const coach = choice.data?.coach ?? 'bro';
  // Same line for a given mood all day, so the card's text doesn't change on every render.
  const seed = Number(today.replaceAll('-', ''));

  return {
    data: {
      coach,
      band: choice.data?.coach_band ?? null,
      outfit: choice.data?.coach_outfit ?? null,
      mood: result.mood,
      physique: result.physique,
      missedTrainingDays: result.missedTrainingDays,
      line: pickLine(coach, result.mood, seed),
      streak,
      weekCount: inWeek.length,
      weekTarget: target,
      trainingDays,
      hitDay,
    },
    isPending: false,
  };
}
