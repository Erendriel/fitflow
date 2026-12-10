import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { cancelCoachReminders } from '@/features/notifications/scheduler';
import { supabase } from '@/infrastructure/supabase/client';

type SessionState = { session: Session | null; isLoading: boolean };

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });
  const queryClient = useQueryClient();

  useEffect(() => {
    // onAuthStateChange fires INITIAL_SESSION first, restored from encrypted storage.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ session, isLoading: false });
      // Never show one user's cached data to the next one.
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        // Scheduled reminders carry this user's coach and plan; never show them to the next account.
        cancelCoachReminders().catch((e: unknown) => console.warn('cancel reminders failed', e));
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export function useSession() {
  const ctx = use(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
