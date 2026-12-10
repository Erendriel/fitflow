import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { PreferenceInput, preferenceCopy } from '@/features/onboarding/components/preference-input';
import { ProfileFields, useProfileForm } from '@/features/onboarding/components/profile-fields';
import { preferencesSchema, type Draft, type PreferenceField, type Preferences } from '@/features/onboarding/schemas';
import { useActivePlan, useAssignPlan } from '@/features/workouts/hooks/use-plans';
import type { Profile } from '@/infrastructure/repositories/profile-repository';
import { Button, ErrorState, SectionHeader, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { radius, spacing } from '@/shared/theme';

import { usePreferences, useProfile, useRecommendFor, useSaveProfile } from '../hooks/use-profile';

const fields: PreferenceField[] = ['goal', 'level', 'daysPerWeek', 'sessionMinutes', 'location', 'equipment'];
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function EditProfile() {
  const profile = useProfile();
  const prefs = usePreferences();

  if (profile.isPending || prefs.isPending) {
    return (
      <Screen edges={[]} contentInsetAdjustmentBehavior="automatic">
        <Skeleton height={72} radius={radius.sm} />
        <Skeleton height={72} radius={radius.sm} />
        <Skeleton height={320} radius={radius.md} />
      </Screen>
    );
  }
  if (profile.isError || prefs.isError) {
    return (
      <Screen edges={[]} scroll={false}>
        <ErrorState
          message="We couldn't load your profile."
          onRetry={() => void Promise.all([profile.refetch(), prefs.refetch()])}
        />
      </Screen>
    );
  }
  return <EditProfileForm profile={profile.data} prefs={prefs.data} />;
}

function EditProfileForm({ profile, prefs }: { profile: Profile; prefs: Preferences | null }) {
  const form = useProfileForm(profile);
  const [draft, setDraft] = useState<Draft>(prefs ?? { equipment: [] });
  const save = useSaveProfile();
  const recommendFor = useRecommendFor();
  const assign = useAssignPlan();
  const active = useActivePlan();
  const parsedPrefs = preferencesSchema.safeParse(draft);

  const offerSwitch = (next: Preferences) =>
    recommendFor.mutate(next, {
      onSuccess: ({ plan, recommendation }) => {
        if (plan.id === active.data?.plan.id) {
          Alert.alert('Your plan still fits', 'It remains the best match for your new preferences.', [
            { text: 'OK', onPress: () => router.back() },
          ]);
          return;
        }
        Alert.alert(`Switch to ${plan.name}?`, recommendation.explanation, [
          { text: 'Keep current plan', style: 'cancel', onPress: () => router.back() },
          {
            text: 'Switch',
            onPress: () =>
              assign.mutate(plan.id, {
                onSuccess: () => {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  router.back();
                },
                onError: () => Alert.alert("Couldn't switch plans", 'Your profile is saved. Try again from Workouts.'),
              }),
          },
        ]);
      },
      onError: () => Alert.alert("Couldn't check for a better plan", 'Your profile is saved.', [{ text: 'OK', onPress: () => router.back() }]),
    });

  const submit = () =>
    void form.handleSubmit((values) => {
      if (!parsedPrefs.success) return;
      const next = parsedPrefs.data;
      save.mutate(
        { ...values, prefs: next },
        {
          onSuccess: () => {
            if (sameJson(prefs, next)) return router.back();
            Alert.alert('Update your plan?', 'Your preferences changed. Want us to look for a plan that fits them better?', [
              { text: 'Not now', style: 'cancel', onPress: () => router.back() },
              { text: 'Find a plan', onPress: () => offerSwitch(next) },
            ]);
          },
          onError: () => Alert.alert("Couldn't save", 'Check your connection and try again.'),
        },
      );
    })();

  const busy = save.isPending || recommendFor.isPending || assign.isPending;

  return (
    <Screen keyboard edges={['bottom']} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionHeader title="About you" />
        <ProfileFields control={form.control} />
      </View>
      {fields.map((field) => (
        <View key={field} style={styles.section}>
          <View>
            <SectionHeader title={preferenceCopy[field].title} />
            <Text variant="caption">{preferenceCopy[field].subtitle}</Text>
          </View>
          <PreferenceInput field={field} draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        </View>
      ))}
      <Button title="Save" size="lg" loading={busy} disabled={!parsedPrefs.success} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xxl },
  section: { gap: spacing.md },
});
