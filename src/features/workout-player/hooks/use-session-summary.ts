import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { useSession } from '@/features/auth/session-provider';
import { sessionRepository } from '@/infrastructure/repositories/session-repository';

/** A saved session and its exercise results, read from the device (works offline). `session` null = not found. */
export function useSessionSummary(sessionId: string) {
  const db = useSQLiteContext();
  const userId = useSession().session?.user.id ?? '';
  return useQuery({
    queryKey: ['sessions', userId, 'detail', sessionId],
    queryFn: async () => {
      const [session, exercises] = await Promise.all([
        sessionRepository.get(db, userId, sessionId),
        sessionRepository.exercises(db, sessionId),
      ]);
      return { session, exercises };
    },
    enabled: !!userId,
  });
}
