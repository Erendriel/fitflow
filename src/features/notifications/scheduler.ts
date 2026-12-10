import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { DEFAULT_REMINDER_TIME, planReminders, type ReminderInput } from '@/features/retention';

export type ReminderSettings = { enabled: boolean; reminderTime: string };
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  reminderTime: DEFAULT_REMINDER_TIME,
};
export type ReminderPermission = 'granted' | 'undetermined' | 'denied';

/** Prefix of every reminder FitFlow schedules, so a reschedule never touches anything else. */
export const REMINDER_PREFIX = 'fitflow-coach-';
const CHANNEL_ID = 'coach-reminders';

/** Call once at app start: a reminder that fires while the app is open still shows as a banner. */
export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function reminderPermission(): Promise<ReminderPermission> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || p.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Shows the system prompt (once; later calls just report the answer). Android needs a channel before it can prompt. */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Coach reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  await Notifications.requestPermissionsAsync();
  return reminderPermission();
}

const atLocal = (day: string, hhmm: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

let queue: Promise<unknown> = Promise.resolve();

/**
 * Cancels FitFlow's pending reminders and schedules the next week from `planReminders`. Runs one at a time
 * (Home and the summary can both trigger it). Returns how many were scheduled (0 when off or not allowed).
 */
/** Removes FitFlow's pending reminders (on sign-out the next account must not get this one's coach). */
async function cancelPending() {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((r) => r.identifier.startsWith(REMINDER_PREFIX))
      .map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier)),
  );
}

export function cancelCoachReminders(): Promise<void> {
  const next = queue.then(cancelPending, cancelPending);
  queue = next.catch(() => undefined);
  return next;
}

/** Development only: one notification in `seconds`, to check how reminders look. */
export async function sendTestReminder(title: string, body: string, seconds = 10): Promise<boolean> {
  if ((await reminderPermission()) !== 'granted' && (await requestReminderPermission()) !== 'granted')
    return false;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}

export function scheduleCoachReminders(
  input: Omit<ReminderInput, 'reminderTime'>,
  settings: ReminderSettings,
): Promise<number> {
  const run = async () => {
    await cancelPending();
    if (!settings.enabled || (await reminderPermission()) !== 'granted') return 0;
    const reminders = planReminders({ ...input, reminderTime: settings.reminderTime });
    await Promise.all(
      reminders.map((r) =>
        Notifications.scheduleNotificationAsync({
          identifier: `${REMINDER_PREFIX}${r.day}-${r.kind}`,
          content: { title: r.title, body: r.body, data: { kind: r.kind } },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: atLocal(r.day, r.at),
            channelId: CHANNEL_ID,
          },
        }),
      ),
    );
    return reminders.length;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}
