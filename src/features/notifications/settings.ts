import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';

import {
  DEFAULT_REMINDER_SETTINGS,
  reminderPermission,
  requestReminderPermission,
  type ReminderSettings,
} from './scheduler';

/** Device-local: reminders belong to this phone, not the account. */
const KEY = 'fitflow.reminder-settings';
const schema = z.object({ enabled: z.boolean(), reminderTime: z.string().regex(/^\d{2}:\d{2}$/) });

export const notificationKeys = {
  settings: ['notifications', 'settings'] as const,
  permission: ['notifications', 'permission'] as const,
};

export function useReminderSettings() {
  return useQuery({
    queryKey: notificationKeys.settings,
    queryFn: async (): Promise<ReminderSettings> => {
      const raw = await Storage.getItem(KEY);
      const parsed = raw ? schema.safeParse(JSON.parse(raw)) : null;
      return parsed?.success ? parsed.data : DEFAULT_REMINDER_SETTINGS;
    },
    staleTime: Infinity,
  });
}

export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (s: ReminderSettings) => Storage.setItem(KEY, JSON.stringify(s)),
    onMutate: (s) => queryClient.setQueryData(notificationKeys.settings, s),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.settings }),
  });
}

/** Re-read when the app comes back (the user may have changed it in the system Settings). */
export function useReminderPermission() {
  const query = useQuery({ queryKey: notificationKeys.permission, queryFn: reminderPermission });
  const { refetch } = query;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refetch());
    return () => sub.remove();
  }, [refetch]);
  return query;
}

export function useRequestReminderPermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestReminderPermission,
    onSuccess: (p) => queryClient.setQueryData(notificationKeys.permission, p),
  });
}
