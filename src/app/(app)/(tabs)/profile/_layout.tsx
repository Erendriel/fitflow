import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/shared/theme/navigation';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Profile', headerLargeTitle: true }} />
      <Stack.Screen name="edit" options={{ title: 'Edit profile' }} />
    </Stack>
  );
}
