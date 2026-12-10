import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/shared/theme/navigation';

export default function ProgressLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Progress', headerLargeTitle: true }} />
    </Stack>
  );
}
