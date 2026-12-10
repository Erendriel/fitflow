import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createPlayer, transition, type PlayerState } from '../services/session-machine';
import { usePlayerStore, type ActiveSession } from '../store';

import { useSaveSession } from './use-save-session';

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => true },
}));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/infrastructure/repositories/session-repository', () => ({ sessionRepository: { save: jest.fn() } }));
jest.mock('@/infrastructure/sync/session-sync', () => {
  const syncNow = jest.fn(() => Promise.resolve());
  return { syncNow, useSyncNow: () => syncNow, sessionsQueryKey: (u: string) => ['sessions', u] };
});

const { sessionRepository } = jest.requireMock<{ sessionRepository: { save: jest.Mock } }>(
  '@/infrastructure/repositories/session-repository',
);
const { syncNow } = jest.requireMock<{ syncNow: jest.Mock }>('@/infrastructure/sync/session-sync');
const { router } = jest.requireMock<{ router: { replace: jest.Mock } }>('expo-router');

const step = (s: PlayerState, e: Parameters<typeof transition>[1]) => {
  const r = transition(s, e);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

function finishedSession(): ActiveSession {
  let player = createPlayer([{ exerciseId: 'squat', name: 'Squat', sets: 1, reps: 10, seconds: null, restSeconds: 0 }]);
  player = step(player, { type: 'START', now: 1_000 });
  player = step(player, { type: 'COMPLETE_STEP', now: 31_000 });
  return { sessionId: '00000000-0000-4000-8000-000000000001', planSessionId: 'p1', name: 'Day 1', userId: 'u1', estMinutes: 5, player };
}

async function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = await renderHook(() => useSaveSession(), { wrapper });
  return { ...hook, invalidate };
}

beforeEach(() => {
  jest.clearAllMocks();
  usePlayerStore.setState({ active: finishedSession() });
});

test('saves once even when triggered twice (effect + button), then opens the summary', async () => {
  let resolve!: (v: boolean) => void;
  sessionRepository.save.mockReturnValue(new Promise((r) => (resolve = r)));
  const { result, invalidate } = await setup();
  const active = usePlayerStore.getState().active!;

  await act(async () => {
    void result.current.save(active);
    void result.current.save(active);
  });
  await act(async () => resolve(true));
  await act(async () => result.current.save(active)); // a late third call after success

  expect(sessionRepository.save).toHaveBeenCalledTimes(1);
  expect(sessionRepository.save.mock.calls[0][1]).toMatchObject({ id: active.sessionId, status: 'completed', userId: 'u1' });
  expect(syncNow).toHaveBeenCalledTimes(1);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['sessions', 'u1'] });
  expect(usePlayerStore.getState().active).toBeNull();
  expect(router.replace).toHaveBeenCalledWith({ pathname: '/summary/[sessionId]', params: { sessionId: active.sessionId } });
});

test('keeps the session on failure and saves it on retry', async () => {
  sessionRepository.save.mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce(true);
  const { result } = await setup();
  const active = usePlayerStore.getState().active!;

  await act(async () => result.current.save(active));
  expect(result.current.error?.message).toBe('disk full');
  expect(usePlayerStore.getState().active).toBe(active);
  expect(router.replace).not.toHaveBeenCalled();

  await act(async () => result.current.save(active));
  expect(result.current.error).toBeNull();
  expect(sessionRepository.save).toHaveBeenCalledTimes(2);
  expect(usePlayerStore.getState().active).toBeNull();
});
