import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { AuthScreen } from '@/features/auth/components/auth-screen';
import { FormError } from '@/features/auth/components/form-error';
import { errorText, useSignUp } from '@/features/auth/hooks/use-auth-actions';
import { signUpSchema, type SignUpInput } from '@/features/auth/schemas';
import { Button, EmptyState, FormTextField } from '@/shared/components';

export default function SignUpScreen() {
  const signUp = useSignUp();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const { control, handleSubmit, getValues } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const submit = () => void handleSubmit((values) => signUp.mutate(values))();

  // When the project requires email confirmation, sign-up succeeds without a session.
  if (signUp.data && !signUp.data.signedIn) {
    return (
      <AuthScreen title="Check your inbox">
        <EmptyState
          icon={{ ios: 'envelope.badge', android: 'mark_email_unread' }}
          title="Confirm your email"
          message={`We sent a link to ${getValues('email')}. Open it on this phone to finish creating your account.`}
          action={{ label: 'Back to sign in', onPress: () => router.replace('/sign-in') }}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Create your account"
      subtitle="A plan built around your goals, schedule and equipment."
      footer={
        <Button variant="ghost" title="Already have an account? Sign in" onPress={() => router.back()} />
      }>
      <FormError message={errorText(signUp.error)} />
      <FormTextField
        control={control}
        name="name"
        label="Name"
        testID="name-input"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <FormTextField
        ref={emailRef}
        control={control}
        name="email"
        label="Email"
        testID="email-input"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <FormTextField
        ref={passwordRef}
        control={control}
        name="password"
        label="Password"
        testID="password-input"
        hint="At least 8 characters."
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Create account" size="lg" loading={signUp.isPending} onPress={submit} />
    </AuthScreen>
  );
}
