import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/shared/theme/navigation';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ ...stackScreenOptions, headerTitle: '', headerTransparent: true }}>
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
    </Stack>
  );
}
