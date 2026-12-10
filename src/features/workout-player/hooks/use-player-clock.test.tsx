import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { usePlayerStore } from '../store';

import { usePlayerClock } from './use-player-clock';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => true },
}));

const T0 = 1_700_000_000_000;

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  jest.clearAllMocks();
  const s = usePlayerStore.getState();
  s.begin({ sessionId: 's1', planSessionId: null, name: 'Core', userId: 'u1', estMinutes: null }, [
    { exerciseId: 'plank', name: 'Plank', sets: 2, reps: null, seconds: 10, restSeconds: 5 },
  ]);
  s.dispatch({ type: 'START', now: T0 });
});
afterEach(() => jest.useRealTimers());

const player = () => usePlayerStore.getState().active!.player;

test('a timed set that reaches zero advances to rest with a success haptic; rest warns 3 s before the end', async () => {
  await renderHook(() => usePlayerClock(usePlayerStore((s) => s.active!.player)));
  expect(player().stepIndex).toBe(0);

  await act(async () => jest.advanceTimersByTime(10_250));
  expect(player().steps[player().stepIndex].kind).toBe('rest');
  expect(player().stepStartedAt).toBe(T0 + 10_000); // the rest starts when the set ended, not at the tick
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);

  await act(async () => jest.advanceTimersByTime(2_500)); // 2.5 s left of rest
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

  await act(async () => jest.advanceTimersByTime(3_000));
  expect(player().stepIndex).toBe(2); // second set
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
});

test('does not tick while paused', async () => {
  usePlayerStore.getState().dispatch({ type: 'PAUSE', now: T0 + 1_000 });
  await renderHook(() => usePlayerClock(usePlayerStore((s) => s.active!.player)));
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(player().status).toBe('paused');
  expect(player().stepIndex).toBe(0);
});
