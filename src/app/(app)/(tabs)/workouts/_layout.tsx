import { Stack } from 'expo-router';

import { stackScreenOptions } from '@/shared/theme/navigation';

export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Workouts', headerLargeTitle: true }} />
    </Stack>
  );
}
