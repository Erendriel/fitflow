import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { useSignOut } from '@/features/auth/hooks/use-auth-actions';
import { useSession } from '@/features/auth/session-provider';
import { CoachArt, COACHES } from '@/features/coach';
import { formatTrainingDays } from '@/features/onboarding/components/weekday-picker';
import { labels, type Preferences } from '@/features/onboarding/schemas';
import { ReminderSettings } from '@/features/notifications';
import { bandFromCode, LevelBar, outfitFromCode } from '@/features/rewards';
import { defaultTrainingDays } from '@/features/retention';
import { useCoachState } from '@/features/retention/hooks/use-coach-state';
import { useCoachChoice, useWallet } from '@/features/retention/hooks/use-economy';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  SectionHeader,
  Skeleton,
  Text,
} from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

import { usePreferences, useProfile } from '../hooks/use-profile';
import { DevTools } from './dev-tools';

export function ProfileOverview() {
  const email = useSession().session?.user.email;
  const profile = useProfile();
  const prefs = usePreferences();
  const signOut = useSignOut();

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your plan and history stay saved to your account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () =>
          signOut.mutate(undefined, {
            onError: () => Alert.alert("Couldn't sign out", 'Check your connection and try again.'),
          }),
      },
    ]);

  const loading = profile.isPending || prefs.isPending;
  const error = profile.isError || prefs.isError;

  return (
    <Screen edges={[]} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      {loading ? (
        <View style={styles.content}>
          <Skeleton height={88} radius={radius.md} />
          <Skeleton height={260} radius={radius.md} />
        </View>
      ) : error ? (
        <ErrorState
          message="We couldn't load your profile."
          onRetry={() => void Promise.all([profile.refetch(), prefs.refetch()])}
        />
      ) : (
        <>
          <Card
            accessible
            accessibilityLabel={`${profile.data.name ?? 'No name'}, ${email ?? ''}`}
            style={styles.identity}>
            <Text variant="heading">{profile.data.name ?? 'No name yet'}</Text>
            {email && <Text variant="caption">{email}</Text>}
            {profile.data.age != null && <Text variant="caption">{profile.data.age} years old</Text>}
          </Card>
          <RewardsSection />
          <ReminderSettings />
          {__DEV__ && <DevTools />}
          <SectionHeader title="Training preferences" />
          {prefs.data ? (
            <PreferenceSummary prefs={prefs.data} />
          ) : (
            <EmptyState title="No preferences yet" message="Add them to get a plan that fits." />
          )}
          <Button
            title="Edit profile"
            variant="secondary"
            icon={{ ios: 'pencil', android: 'edit' }}
            onPress={() => router.push('/profile/edit')}
          />
        </>
      )}
      <Button
        title="Sign out"
        variant="destructive"
        loading={signOut.isPending}
        onPress={confirmSignOut}
        style={styles.signOut}
      />
    </Screen>
  );
}

/** Coach (→ locker), level/XP and the shop with the balance. Cached data, so it also renders offline. */
function RewardsSection() {
  const choice = useCoachChoice().data;
  const mood = useCoachState().data?.mood ?? 'happy';
  const wallet = useWallet().data;
  const coach = choice?.coach ?? 'bro';
  return (
    <View style={styles.rewards}>
      <SectionHeader title="Coach and rewards" />
      <Card
        onPress={() => router.push('/coach')}
        accessibilityLabel={`Coach: ${COACHES[coach].name}`}
        accessibilityHint="Change your coach and outfit"
        style={styles.navRow}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <CoachArt
            variant="bust"
            coach={coach}
            mood={mood}
            outfit={outfitFromCode(choice?.coach_outfit)}
            band={bandFromCode(choice?.coach_band)}
            size={48}
          />
        </View>
        <View style={styles.navCopy}>
          <Text variant="subheading">{COACHES[coach].name}</Text>
          <Text variant="caption">Coach, outfit and sweatband</Text>
        </View>
        <Icon name={CHEVRON} size={16} color="textMuted" />
      </Card>
      <Card
        onPress={() => router.push('/shop')}
        accessibilityLabel={wallet ? `Shop, ${wallet.coins} coins` : 'Shop'}
        accessibilityHint="Spend coins on shields, outfits and programs"
        style={styles.shop}>
        {wallet && <LevelBar xp={wallet.xp} />}
        <View style={styles.navRow}>
          <View style={styles.navCopy}>
            <Text variant="subheading">Shop</Text>
            <Text variant="caption">
              {wallet ? `${wallet.coins} coins to spend` : 'Shields, outfits and programs'}
            </Text>
          </View>
          <Icon name={CHEVRON} size={16} color="textMuted" />
        </View>
      </Card>
    </View>
  );
}

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;

function PreferenceSummary({ prefs }: { prefs: Preferences }) {
  const rows: [string, string][] = [
    ['Goal', labels.goal[prefs.goal]],
    ['Level', labels.level[prefs.level]],
    ['Days per week', String(prefs.daysPerWeek)],
    ['Training days', formatTrainingDays(prefs.trainingDays ?? defaultTrainingDays(prefs.daysPerWeek))],
    ['Session length', `${prefs.sessionMinutes} min`],
    ['Location', labels.location[prefs.location]],
    ['Equipment', prefs.equipment.map((e) => labels.equipment[e]).join(', ')],
  ];
  return (
    <Card style={styles.summary}>
      {rows.map(([label, value], i) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={[styles.row, i > 0 && styles.divider]}>
          <Text color="textMuted">{label}</Text>
          <Text variant="label" style={styles.value}>
            {value}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  identity: { gap: spacing.xs },
  rewards: { gap: spacing.md },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  navCopy: { flex: 1, gap: spacing.xs / 2 },
  shop: { gap: spacing.lg },
  summary: { paddingVertical: spacing.xs },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  value: { flexShrink: 1, textAlign: 'right' },
  signOut: { marginTop: 'auto' },
});
