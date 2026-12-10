export type AuthGate = {
  status: 'loading' | 'signedOut' | 'signedIn';
  onboarded: boolean;
};

// shortcut: fixed gate so every route group is reachable in Phase 1; Phase 2 derives it from the Supabase session + user_preferences.
export function useAuthGate(): AuthGate {
  return { status: 'signedIn', onboarded: true };
}
