import { useQueryClient } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useCallback, useEffect, useRef, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { sessionRepository } from '@/infrastructure/repositories/session-repository';

import { flushOutbox } from './outbox';

export const sessionsQueryKey = (userId: string) => ['sessions', userId] as const;

/**
 * Keeps local workout sessions and Supabase in step for the signed-in user:
 * pushes queued sessions when online (on reconnect, on foreground, after a save)
 * and pulls the server history once per launch. Mount once inside the signed-in app.
 */
function useSessionSync() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id;
  const { isInternetReachable } = useNetworkState();
  const running = useRef(false);
  const pulledFor = useRef<string | null>(null);

  const sync = useCallback(async () => {
    if (!userId || running.current) return; // one flush at a time keeps upload order
    running.current = true;
    try {
      await flushOutbox(db, userId, sessionRepository.push);
      if (pulledFor.current !== userId) {
        const added = await sessionRepository.pull(db, userId);
        pulledFor.current = userId;
        if (added > 0) await queryClient.invalidateQueries({ queryKey: sessionsQueryKey(userId) });
      }
    } catch (e) {
      // Expected while offline or when the server is down; queued rows stay and retry later.
      console.warn('session sync failed', e);
    } finally {
      running.current = false;
    }
  }, [db, userId, queryClient]);

  useEffect(() => {
    if (isInternetReachable) void sync();
  }, [isInternetReachable, sync]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => sub.remove();
  }, [sync]);

  return sync;
}

const SyncContext = createContext<(() => Promise<void>) | null>(null);

/** Runs session sync for the signed-in app and lets screens trigger it (e.g. right after a save). */
export function SessionSyncProvider({ children }: PropsWithChildren) {
  const sync = useSessionSync();
  return <SyncContext value={sync}>{children}</SyncContext>;
}

export function useSyncNow() {
  const sync = use(SyncContext);
  if (!sync) throw new Error('useSyncNow must be used inside <SessionSyncProvider>');
  return sync;
}
