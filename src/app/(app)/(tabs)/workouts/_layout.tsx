import { Stack } from 'expo-router';

import { WalletBadge } from '@/features/rewards';
import { stackScreenOptions } from '@/shared/theme/navigation';

export default function WorkoutsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Workouts', headerLargeTitle: true, headerRight: () => <WalletBadge /> }} />
      <Stack.Screen name="change-plan" options={{ title: 'Change plan' }} />
    </Stack>
  );
}
