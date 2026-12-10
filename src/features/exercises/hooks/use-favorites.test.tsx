import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useFavorites, useToggleFavorite } from './use-favorites';

jest.mock('@/infrastructure/supabase/client', () => ({ supabase: {} }));
// The hook module builds its repository at import time, so the mock must exist inside the factory.
jest.mock('@/infrastructure/repositories/favorites-repository', () => {
  const repo = { list: jest.fn(), add: jest.fn(), remove: jest.fn() };
  return { createFavoritesRepository: () => repo, repo };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('@/features/auth/session-provider', () => ({ useSession: () => ({ session: { user: { id: 'u1' } } }) }));

const mockRepo = jest.requireMock<{ repo: Record<'list' | 'add' | 'remove', jest.Mock> }>(
  '@/infrastructure/repositories/favorites-repository',
).repo;

const cached = (data: string[]) => ({ data, fromCache: false, fetchedAt: '2026-01-01T00:00:00.000Z' });

async function setup() {
  // gcTime Infinity: no garbage-collection timers left running after the test.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => ({ favorites: useFavorites(), toggle: useToggleFavorite() }), { wrapper });
  await waitFor(() => expect(hook.result.current.favorites.isSuccess).toBe(true));
  return hook;
}

beforeEach(() => jest.clearAllMocks());

test('adds optimistically, before the server answers', async () => {
  mockRepo.list.mockResolvedValueOnce(cached(['a'])).mockResolvedValue(cached(['a', 'b']));
  let resolveAdd!: () => void;
  mockRepo.add.mockReturnValue(new Promise<void>((r) => (resolveAdd = r)));
  const { result } = await setup();

  await act(async () => result.current.toggle.mutate({ exerciseId: 'b', favorite: true }));
  await waitFor(() => expect(result.current.favorites.data).toEqual(new Set(['a', 'b'])));
  expect(mockRepo.add).toHaveBeenCalledWith('b');

  await act(async () => resolveAdd());
  await waitFor(() => expect(result.current.toggle.isSuccess).toBe(true));
});

test('rolls back when the server rejects the change', async () => {
  mockRepo.list.mockResolvedValue(cached(['a']));
  mockRepo.remove.mockRejectedValue(new Error('offline'));
  const { result } = await setup();

  await act(async () => result.current.toggle.mutate({ exerciseId: 'a', favorite: false }));
  await waitFor(() => expect(result.current.toggle.isError).toBe(true));
  expect(result.current.favorites.data).toEqual(new Set(['a']));
});
