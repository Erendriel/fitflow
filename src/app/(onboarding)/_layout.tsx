import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/shared/theme/navigation';

export default function OnboardingLayout() {
  return <Stack screenOptions={{ ...stackScreenOptions, headerShown: false }} />;
}
