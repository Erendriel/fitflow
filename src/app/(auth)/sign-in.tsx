import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { TextInputInstance } from 'react-native';

import { AuthScreen } from '@/features/auth/components/auth-screen';
import { FormError } from '@/features/auth/components/form-error';
import { errorText, useSignIn } from '@/features/auth/hooks/use-auth-actions';
import { signInSchema, type SignInInput } from '@/features/auth/schemas';
import { Button, FormTextField } from '@/shared/components';

export default function SignInScreen() {
  const signIn = useSignIn();
  const passwordRef = useRef<TextInputInstance>(null);
  const { control, handleSubmit } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const submit = () => void handleSubmit((values) => signIn.mutate(values))();

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Pick up where you left off."
      footer={
        <Button variant="ghost" title="New here? Create an account" onPress={() => router.push('/sign-up')} />
      }>
      <FormError message={errorText(signIn.error)} />
      <FormTextField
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
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Sign in" size="lg" loading={signIn.isPending} onPress={submit} />
      <Button variant="ghost" title="Forgot password?" onPress={() => router.push('/forgot-password')} />
    </AuthScreen>
  );
}
