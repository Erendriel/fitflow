import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';

import { AuthScreen } from '@/features/auth/components/auth-screen';
import { FormError } from '@/features/auth/components/form-error';
import { errorText, useSendPasswordReset } from '@/features/auth/hooks/use-auth-actions';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/features/auth/schemas';
import { Button, EmptyState, FormTextField } from '@/shared/components';

export default function ForgotPasswordScreen() {
  const reset = useSendPasswordReset();
  const { control, handleSubmit, getValues } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const submit = () => void handleSubmit(({ email }) => reset.mutate(email))();

  if (reset.isSuccess) {
    return (
      <AuthScreen title="Check your inbox">
        {/* Same message whether or not the account exists, so emails can't be probed. */}
        <EmptyState
          icon={{ ios: 'envelope.badge', android: 'mark_email_unread' }}
          title="Reset link sent"
          message={`If ${getValues('email')} has an account, you'll get a link to choose a new password. Open it on this phone.`}
          action={{ label: 'Back to sign in', onPress: () => router.back() }}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Reset your password" subtitle="We'll email you a link to choose a new one.">
      <FormError message={errorText(reset.error)} />
      <FormTextField
        control={control}
        name="email"
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <Button title="Send reset link" size="lg" loading={reset.isPending} onPress={submit} />
    </AuthScreen>
  );
}
