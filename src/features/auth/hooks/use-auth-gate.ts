import { useQuery } from '@tanstack/react-query';

import { profileRepository } from '@/infrastructure/repositories/profile-repository';

import { useSession } from '../session-provider';

export type AuthGate = {
  status: 'loading' | 'signedOut' | 'signedIn';
  onboarded: boolean;
  /** Set when the onboarding status could not be loaded (offline on first launch). */
  error: Error | null;
  retry: () => void;
};

export const onboardedQueryKey = (userId: string) => ['onboarded', userId] as const;

export function useAuthGate(): AuthGate {
  const { session, isLoading } = useSession();
  const userId = session?.user.id;

  const onboarded = useQuery({
    queryKey: onboardedQueryKey(userId ?? ''),
    queryFn: () => profileRepository.isOnboarded(userId!),
    enabled: !!userId,
    staleTime: Infinity, // changes only when onboarding completes, which updates this query
  });

  if (isLoading) return { status: 'loading', onboarded: false, error: null, retry: () => {} };
  if (!session) return { status: 'signedOut', onboarded: false, error: null, retry: () => {} };
  return {
    status: onboarded.isPending ? 'loading' : 'signedIn',
    onboarded: onboarded.data ?? false,
    error: onboarded.error,
    retry: () => void onboarded.refetch(),
  };
}
