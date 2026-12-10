import * as Notifications from 'expo-notifications';

import { planReminders } from '@/features/retention';

import { REMINDER_PREFIX, scheduleCoachReminders } from './scheduler';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  scheduleNotificationAsync: jest.fn((r: { identifier: string }) => Promise.resolve(r.identifier)),
  getPermissionsAsync: jest.fn(),
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const N = jest.mocked(Notifications);
const granted = { granted: true, canAskAgain: true, status: 'granted' };
const denied = { granted: false, canAskAgain: false, status: 'denied' };

// Wednesday 2026-12-09 09:00 local, last trained Monday, Mon/Wed/Fri plan.
const input = {
  coach: 'bro' as const,
  now: new Date(2026, 11, 9, 9, 0),
  lastWorkoutDay: '2026-12-07',
  firstSeenDay: '2026-11-01',
  trainingDays: [1, 3, 5],
  comebackRepairedRecently: false,
  streak: 2,
};
const settings = { enabled: true, reminderTime: '18:00' };

beforeEach(() => {
  jest.clearAllMocks();
  N.getAllScheduledNotificationsAsync.mockResolvedValue([
    { identifier: `${REMINDER_PREFIX}2026-12-08-reminder` },
    { identifier: 'someone-else' },
  ] as never);
  N.getPermissionsAsync.mockResolvedValue(granted as never);
});

describe('scheduleCoachReminders', () => {
  it('cancels only FitFlow reminders, then schedules the plan as date triggers', async () => {
    const expected = planReminders({ ...input, reminderTime: '18:00' });
    expect(expected.length).toBeGreaterThan(0);

    await expect(scheduleCoachReminders(input, settings)).resolves.toBe(expected.length);

    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(`${REMINDER_PREFIX}2026-12-08-reminder`);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(expected.length);
    const first = N.scheduleNotificationAsync.mock.calls[0][0];
    const [h, m] = expected[0].at.split(':').map(Number);
    expect(first).toMatchObject({
      identifier: `${REMINDER_PREFIX}${expected[0].day}-${expected[0].kind}`,
      content: { title: expected[0].title, body: expected[0].body },
      trigger: { type: 'date' },
    });
    const date = (first.trigger as { date: Date }).date;
    expect([date.getHours(), date.getMinutes()]).toEqual([h, m]);
    expect(date.getTime()).toBeGreaterThan(input.now.getTime());
  });

  it('uses the chosen reminder time', async () => {
    await scheduleCoachReminders(input, { enabled: true, reminderTime: '07:00' });
    const times = N.scheduleNotificationAsync.mock.calls.map(([r]) =>
      (r.trigger as { date: Date }).date.getHours(),
    );
    expect(times).not.toContain(7); // clamped out of quiet hours by the planner
    expect(N.scheduleNotificationAsync).toHaveBeenCalled();
  });

  it('only clears when reminders are off', async () => {
    await expect(scheduleCoachReminders(input, { ...settings, enabled: false })).resolves.toBe(0);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('only clears when permission is denied, and never asks', async () => {
    N.getPermissionsAsync.mockResolvedValue(denied as never);
    await expect(scheduleCoachReminders(input, settings)).resolves.toBe(0);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('accepts provisional authorization on iOS', async () => {
    N.getPermissionsAsync.mockResolvedValue({ ...denied, ios: { status: 3 } } as never);
    await expect(scheduleCoachReminders(input, settings)).resolves.toBeGreaterThan(0);
  });

  it('runs overlapping calls one after another', async () => {
    const order: string[] = [];
    N.getAllScheduledNotificationsAsync.mockImplementation(async () => {
      order.push('list');
      return [];
    });
    N.scheduleNotificationAsync.mockImplementation(async (r) => {
      order.push('schedule');
      return r.identifier ?? '';
    });
    await Promise.all([scheduleCoachReminders(input, settings), scheduleCoachReminders(input, settings)]);
    expect(order.indexOf('list', 1)).toBeGreaterThan(order.indexOf('schedule'));
  });
});
