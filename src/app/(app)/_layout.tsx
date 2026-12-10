import { Stack } from 'expo-router';

import { SessionSyncProvider } from '@/infrastructure/sync/session-sync';
import { stackScreenOptions } from '@/shared/theme/navigation';

export default function AppLayout() {
  return (
    <SessionSyncProvider>
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="plan-session/[id]" options={{ title: '' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
        <Stack.Screen name="shop" options={{ title: 'Shop' }} />
        <Stack.Screen name="coach" options={{ title: 'Your coach' }} />
        {/* The player owns the screen; leaving goes through its own cancel confirmation. */}
        <Stack.Screen
          name="player/[sessionId]"
          options={{
            presentation: 'fullScreenModal',
            headerShown: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="summary/[sessionId]"
          options={{
            headerShown: false,
            gestureEnabled: false,
            animation: 'fade',
          }}
        />
      </Stack>
    </SessionSyncProvider>
  );
}
