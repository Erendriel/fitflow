import * as Linking from 'expo-linking';

import type { SignInInput, SignUpInput } from '@/features/auth/schemas';
import { supabase } from '@/infrastructure/supabase/client';

export const authRepository = {
  async signIn({ email, password }: SignInInput) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },

  /** Returns whether the user is signed in right away (false when email confirmation is required). */
  async signUp({ name, email, password }: SignUpInput) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } }, // read by the profiles trigger
    });
    if (error) throw error;
    return { signedIn: !!data.session };
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  async sendPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: Linking.createURL('/reset-password'),
    });
    if (error) throw error;
  },

  /** The reset link opens the app with a one-time PKCE code; trading it in signs the user in. */
  async exchangeRecoveryCode(code: string) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  },

  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  },
};
