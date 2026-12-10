import { useMutation } from '@tanstack/react-query';

import { authRepository } from '@/infrastructure/repositories/auth-repository';

import { authErrorMessage } from '../services/auth-errors';

// Each action is a mutation so screens get isPending/error without local state.
// Navigation after success is automatic: the session change flips the route guards.

export const useSignIn = () => useMutation({ mutationFn: authRepository.signIn });
export const useSignUp = () => useMutation({ mutationFn: authRepository.signUp });
export const useSignOut = () => useMutation({ mutationFn: authRepository.signOut });
export const useSendPasswordReset = () => useMutation({ mutationFn: authRepository.sendPasswordReset });
export const useUpdatePassword = () => useMutation({ mutationFn: authRepository.updatePassword });

/** User-facing message for a mutation's error, or null. */
export const errorText = (error: unknown) => (error ? authErrorMessage(error) : null);
