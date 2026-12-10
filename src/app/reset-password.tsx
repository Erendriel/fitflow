import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { AuthScreen } from '@/features/auth/components/auth-screen';
import { FormError } from '@/features/auth/components/form-error';
import { errorText, useUpdatePassword } from '@/features/auth/hooks/use-auth-actions';
import { resetPasswordSchema, type ResetPasswordInput } from '@/features/auth/schemas';
import { authRepository } from '@/infrastructure/repositories/auth-repository';
import { Button, EmptyState, ErrorState, FormTextField, Skeleton } from '@/shared/components';

// Opened from the reset email: fitflow://reset-password?code=...
export default function ResetPasswordScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const exchange = useMutation({ mutationFn: authRepository.exchangeRecoveryCode });
  const update = useUpdatePassword();
  const confirmRef = useRef<TextInputInstance>(null);
  const { control, handleSubmit } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  // A code is single-use: guard against the effect running twice (StrictMode, re-renders).
  const exchangedCode = useRef<string | null>(null);
  const { mutate: exchangeCode } = exchange;
  useEffect(() => {
    if (!code || exchangedCode.current === code) return;
    exchangedCode.current = code;
    exchangeCode(code);
  }, [code, exchangeCode]);

  const submit = () => void handleSubmit(({ password }) =>
    update.mutate(password, { onSuccess: () => router.replace('/') }),
  )();

  if (!code) {
    return (
      <AuthScreen title="Reset your password">
        <EmptyState
          title="Open the link from your email"
          message="This screen needs the reset link we emailed you."
          action={{ label: 'Request a new link', onPress: () => router.replace('/forgot-password') }}
        />
      </AuthScreen>
    );
  }

  if (exchange.isError) {
    return (
      <AuthScreen title="Reset your password">
        <ErrorState title="Link not valid" message={errorText(exchange.error) ?? undefined} />
        <Button title="Request a new link" onPress={() => router.replace('/forgot-password')} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Choose a new password">
      {exchange.isPending ? (
        <Skeleton height={56} />
      ) : (
        <>
          <FormError message={errorText(update.error)} />
          <FormTextField
            control={control}
            name="password"
            label="New password"
            hint="At least 8 characters."
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <FormTextField
            ref={confirmRef}
            control={control}
            name="confirm"
            label="Confirm password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Button title="Save password" size="lg" loading={update.isPending} onPress={submit} />
        </>
      )}
    </AuthScreen>
  );
}
