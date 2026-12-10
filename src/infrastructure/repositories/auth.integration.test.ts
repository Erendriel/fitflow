/**
 * Runs against a real Supabase (local: `npx supabase start`). Needs SUPABASE_URL and SUPABASE_ANON_KEY; skipped when they are missing.
 * Uses its own client with in-memory storage: the app client depends on native secure storage.
 */
import { createClient } from '@supabase/supabase-js';

import { authErrorMessage } from '@/features/auth/services/auth-errors';

import type { Database } from '../supabase/database.types';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const describeIfDb = url && key ? describe : describe.skip;

function newClient() {
  const mem = new Map<string, string>();
  return createClient<Database>(url!, key!, {
    auth: {
      persistSession: true,
      autoRefreshToken: false,
      storage: {
        getItem: async (k) => mem.get(k) ?? null,
        setItem: async (k, v) => void mem.set(k, v),
        removeItem: async (k) => void mem.delete(k),
      },
    },
  });
}

const uniqueEmail = () => `it-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

describeIfDb('auth against Supabase', () => {
  jest.setTimeout(20_000);

  test('sign-up creates a session and a profile with the given name', async () => {
    const client = newClient();
    const { data, error } = await client.auth.signUp({
      email: uniqueEmail(),
      password: 'correct-horse-1',
      options: { data: { name: 'Integration Ana' } },
    });
    expect(error).toBeNull();
    expect(data.session).not.toBeNull(); // local config has email confirmation off

    const profile = await client.from('profiles').select('name').eq('id', data.user!.id).single();
    expect(profile.error).toBeNull();
    expect(profile.data?.name).toBe('Integration Ana');

    const prefs = await client.from('user_preferences').select('onboarded_at').maybeSingle();
    expect(prefs.data).toBeNull(); // a new user is not onboarded yet
  });

  test('wrong password maps to a friendly message', async () => {
    const client = newClient();
    const email = uniqueEmail();
    await client.auth.signUp({ email, password: 'correct-horse-1' });
    await client.auth.signOut();

    const { error } = await client.auth.signInWithPassword({ email, password: 'wrong-password' });
    expect(authErrorMessage(error)).toBe('Email or password is incorrect.');
  });

  test("a user cannot read another user's profile", async () => {
    const a = newClient();
    const b = newClient();
    const { data: aData } = await a.auth.signUp({ email: uniqueEmail(), password: 'correct-horse-1' });
    await b.auth.signUp({ email: uniqueEmail(), password: 'correct-horse-1' });

    const { data } = await b.from('profiles').select('id').eq('id', aData.user!.id);
    expect(data).toEqual([]); // RLS hides it rather than erroring
  });

  test('sign-out clears the session', async () => {
    const client = newClient();
    await client.auth.signUp({ email: uniqueEmail(), password: 'correct-horse-1' });
    await client.auth.signOut();
    const { data } = await client.auth.getSession();
    expect(data.session).toBeNull();
  });
});
