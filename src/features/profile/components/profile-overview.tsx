import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { useSignOut } from '@/features/auth/hooks/use-auth-actions';
import { useSession } from '@/features/auth/session-provider';
import { labels, type Preferences } from '@/features/onboarding/schemas';
import { Button, Card, EmptyState, ErrorState, SectionHeader, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

import { usePreferences, useProfile } from '../hooks/use-profile';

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
          <Card accessible accessibilityLabel={`${profile.data.name ?? 'No name'}, ${email ?? ''}`} style={styles.identity}>
            <Text variant="heading">{profile.data.name ?? 'No name yet'}</Text>
            {email && <Text variant="caption">{email}</Text>}
            {profile.data.age != null && <Text variant="caption">{profile.data.age} years old</Text>}
          </Card>
          <SectionHeader title="Training preferences" />
          {prefs.data ? (
            <PreferenceSummary prefs={prefs.data} />
          ) : (
            <EmptyState title="No preferences yet" message="Add them to get a plan that fits." />
          )}
          <Button title="Edit profile" variant="secondary" icon={{ ios: 'pencil', android: 'edit' }} onPress={() => router.push('/profile/edit')} />
        </>
      )}
      <Button title="Sign out" variant="destructive" loading={signOut.isPending} onPress={confirmSignOut} style={styles.signOut} />
    </Screen>
  );
}

function PreferenceSummary({ prefs }: { prefs: Preferences }) {
  const rows: [string, string][] = [
    ['Goal', labels.goal[prefs.goal]],
    ['Level', labels.level[prefs.level]],
    ['Days per week', String(prefs.daysPerWeek)],
    ['Session length', `${prefs.sessionMinutes} min`],
    ['Location', labels.location[prefs.location]],
    ['Equipment', prefs.equipment.map((e) => labels.equipment[e]).join(', ')],
  ];
  return (
    <Card style={styles.summary}>
      {rows.map(([label, value], i) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${value}`} style={[styles.row, i > 0 && styles.divider]}>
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
  summary: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  value: { flexShrink: 1, textAlign: 'right' },
  signOut: { marginTop: 'auto' },
});
