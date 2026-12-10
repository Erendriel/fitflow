import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/space-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { useAuthGate } from '@/features/auth/hooks/use-auth-gate';
import { SessionProvider } from '@/features/auth/session-provider';
import { configureNotifications } from '@/features/notifications/scheduler';
import { migrate } from '@/infrastructure/db/schema';
import { ErrorState } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { navigationTheme } from '@/shared/theme/navigation';

SplashScreen.preventAutoHideAsync();
configureNotifications();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5 * 60_000, retry: 1 } },
});

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <SQLiteProvider databaseName="fitflow.db" onInit={migrate}>
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <RootStack />
          </SessionProvider>
        </QueryClientProvider>
      </SQLiteProvider>
    </ThemeProvider>
  );
}

function RootStack() {
  const [fontsLoaded, fontError] = useFonts({ SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const { status, onboarded, error, retry } = useAuthGate();
  // A font failure must not block the app: fall back to the system font.
  const ready = (fontsLoaded || !!fontError) && status !== 'loading';
  // Wait only on first launch. Later loading states (e.g. right after sign-in) keep the
  // navigator mounted so the current screen and its state survive.
  const [booted, setBooted] = useState(false);
  if (ready && !booted) setBooted(true); // derived-state update during render, no extra effect pass

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready && !booted) return null;
  if (error && status === 'signedIn') {
    // Without the onboarding status we can't pick a route; never guess.
    return (
      <Screen scroll={false}>
        <ErrorState message="We couldn't load your profile. Check your connection." onRetry={retry} />
      </Screen>
    );
  }

  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Unguarded: opening the reset link signs the user in before they pick a new password. */}
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}
