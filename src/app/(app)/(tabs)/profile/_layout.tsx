import { Stack } from 'expo-router';

import { WalletBadge } from '@/features/rewards';
import { stackScreenOptions } from '@/shared/theme/navigation';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Profile', headerLargeTitle: true, headerRight: () => <WalletBadge /> }} />
      <Stack.Screen name="edit" options={{ title: 'Edit profile' }} />
    </Stack>
  );
}
