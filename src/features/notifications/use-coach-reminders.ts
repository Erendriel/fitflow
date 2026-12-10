import { useEffect, useRef } from 'react';

import { toLocalDay } from '@/core/dates';
import { useSession } from '@/features/auth/session-provider';
import { useSessions } from '@/features/progress';
import { useCoachState } from '@/features/retention/hooks/use-coach-state';

import { scheduleCoachReminders } from './scheduler';
import { useReminderPermission, useReminderSettings, useRequestReminderPermission } from './settings';

/**
 * Keeps the week of coach reminders in sync with the training data. Mounted on Home, so it runs on app open
 * and again after a workout save (the saved session changes the inputs). Never asks for permission.
 */
export function useCoachReminders() {
  const coach = useCoachState().data;
  const createdAt = useSession().session?.user.created_at;
  const sessions = useSessions().data;
  const settings = useReminderSettings().data;
  const permission = useReminderPermission().data;

  const today = toLocalDay(new Date());
  const lastWorkoutDay =
    sessions
      ?.filter((s) => s.status === 'completed')
      .map((s) => toLocalDay(s.startedAt))
      .sort()
      .at(-1) ?? null;
  const input =
    coach && settings
      ? {
          coach: coach.coach,
          lastWorkoutDay,
          firstSeenDay: createdAt ? toLocalDay(createdAt) : today,
          trainingDays: coach.trainingDays,
          comebackRepairedRecently: !!coach.hitDay && coach.streak.weeks.at(-2)?.state === 'repaired',
          streak: coach.streak.current,
        }
      : null;
  // `today` in the key: a new day re-plans even without new data.
  const key = input && settings ? JSON.stringify([input, settings, permission, today]) : null;

  useEffect(() => {
    if (!key) return;
    const [i, s] = JSON.parse(key) as [NonNullable<typeof input>, NonNullable<typeof settings>];
    scheduleCoachReminders({ ...i, now: new Date() }, s).catch((e: unknown) =>
      console.warn('reminder scheduling failed', e),
    );
  }, [key]);
}

/** The spec's moment for the system prompt: right after a completed workout, never at launch. Asks once. */
export function useAskForRemindersAfterWorkout(completed: boolean) {
  const enabled = useReminderSettings().data?.enabled;
  const permission = useReminderPermission().data;
  const { mutate } = useRequestReminderPermission();
  const asked = useRef(false);
  useEffect(() => {
    if (!completed || !enabled || permission !== 'undetermined' || asked.current) return;
    asked.current = true;
    mutate();
  }, [completed, enabled, permission, mutate]);
}
