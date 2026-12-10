import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';

import { sessionRepository } from '@/infrastructure/repositories/session-repository';
import { sessionsQueryKey, useSyncNow } from '@/infrastructure/sync/session-sync';

import { buildSessionRecord } from '../services/session-record';
import { usePlayerStore, type ActiveSession } from '../store';

/**
 * Saves a finished workout once, then opens its summary. A second call while a save is in
 * flight (effect + button, double tap) is ignored; the repository also ignores a repeated id.
 * On failure the in-memory session is kept so `save` can be retried.
 */
export function useSaveSession() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const syncNow = useSyncNow();
  const inFlight = useRef(false);
  const [error, setError] = useState<Error | null>(null);

  const save = useCallback(
    async (active: ActiveSession) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setError(null);
      try {
        const record = buildSessionRecord(active.player, {
          id: active.sessionId,
          userId: active.userId,
          planSessionId: active.planSessionId,
          name: active.name,
        });
        await sessionRepository.save(db, record);
        void syncNow(); // uploads in the background; offline it stays queued in the outbox
        void queryClient.invalidateQueries({ queryKey: sessionsQueryKey(active.userId) });
        usePlayerStore.getState().clear();
        router.replace({ pathname: '/summary/[sessionId]', params: { sessionId: active.sessionId } });
        // inFlight stays true: this session is done, nothing may save it again from this screen.
      } catch (e) {
        inFlight.current = false;
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    },
    [db, queryClient, syncNow],
  );

  return { save, error };
}
