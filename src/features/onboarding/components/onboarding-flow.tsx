import { useEffect, useState } from 'react';
import { Alert, BackHandler, StyleSheet, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';

import { useSignOut } from '@/features/auth/hooks/use-auth-actions';
import { CoachPicker } from '@/features/coach';
import { Button, IconButton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { minTouch, motion, spacing } from '@/shared/theme';

import { useCompleteOnboarding } from '../hooks/use-complete-onboarding';
import { isStepValid, onboardingSchema, steps } from '../schemas';
import { useOnboardingDraft } from '../store';
import { BuildingPlan } from './building-plan';
import { PlanReveal } from './plan-reveal';
import { preferenceCopy, PreferenceInput } from './preference-input';
import { ProfileFields, useProfileForm } from './profile-fields';
import { StepProgress } from './step-progress';
import { trainingDaysCopy, WeekdayPicker } from './weekday-picker';

const stepCopy = {
  profile: { title: 'First, a little about you', subtitle: "We'll use your name around the app." },
  coach: { title: 'Choose your coach', subtitle: 'They cheer you on, nag a little and demo every move. You can switch later.' },
  trainingDays: trainingDaysCopy,
};

export function OnboardingFlow() {
  const { stepIndex, draft, update, goTo } = useOnboardingDraft();
  const complete = useCompleteOnboarding();
  const form = useProfileForm({ name: draft.name, age: draft.age });
  const reducedMotion = useReducedMotion();
  const [direction, setDirection] = useState<1 | -1>(1);

  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const back = () => {
    setDirection(-1);
    goTo(stepIndex - 1);
  };

  const finish = () => {
    // Read the store directly: the last update may not have re-rendered yet.
    const parsed = onboardingSchema.safeParse(useOnboardingDraft.getState().draft);
    if (parsed.success) return complete.mutate(parsed.data);
    // A draft restored from an older version can miss answers: send the user to the first gap.
    goTo(Math.max(0, steps.findIndex((s) => !isStepValid(s, useOnboardingDraft.getState().draft))));
  };

  const advance = () => {
    if (isLast) return finish();
    setDirection(1);
    goTo(stepIndex + 1);
  };

  const next = () => {
    if (step === 'profile') {
      void form.handleSubmit((values) => {
        update(values);
        advance();
      })();
    } else if (isStepValid(step, draft)) {
      advance();
    }
  };

  // Android back steps backwards through onboarding instead of leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stepIndex === 0 || complete.isPending || complete.data) return false;
      setDirection(-1);
      goTo(stepIndex - 1);
      return true;
    });
    return () => sub.remove();
  }, [stepIndex, goTo, complete.isPending, complete.data]);

  if (complete.data) {
    return <PlanReveal plan={complete.data.plan} recommendation={complete.data.recommendation} onStart={complete.enterApp} />;
  }
  if (complete.isPending || complete.isError) {
    return <BuildingPlan error={complete.error} onRetry={finish} onBack={complete.reset} />;
  }

  const copy = step === 'profile' || step === 'coach' || step === 'trainingDays' ? stepCopy[step] : preferenceCopy[step];
  const entering = reducedMotion ? undefined : (direction > 0 ? FadeInRight : FadeInLeft).duration(motion.base);

  return (
    <Screen keyboard edges={['top', 'bottom']} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.backSlot}>
          {stepIndex > 0 && (
            <IconButton
              icon={{ ios: 'chevron.left', android: 'arrow_back' }}
              accessibilityLabel="Previous step"
              variant="ghost"
              onPress={back}
            />
          )}
        </View>
        <StepProgress current={stepIndex} total={steps.length} />
      </View>

      <Animated.View key={step} entering={entering} style={styles.step}>
        <View style={styles.copy}>
          <Text variant="title" accessibilityRole="header">
            {copy.title}
          </Text>
          <Text color="textMuted">{copy.subtitle}</Text>
        </View>
        {step === 'profile' ? (
          <ProfileFields control={form.control} onSubmitEditing={next} autoFocus={!draft.name} />
        ) : step === 'coach' ? (
          <CoachPicker value={draft.coach ?? null} onChange={(coach) => update({ coach })} />
        ) : step === 'trainingDays' ? (
          <WeekdayPicker
            value={draft.trainingDays ?? []}
            count={draft.daysPerWeek ?? 0}
            onChange={(trainingDays) => update({ trainingDays })}
          />
        ) : (
          <PreferenceInput field={step} draft={draft} onChange={update} />
        )}
      </Animated.View>

      <Button
        title={isLast ? 'Build my plan' : 'Continue'}
        size="lg"
        onPress={next}
        disabled={step !== 'profile' && !isStepValid(step, draft)}
        style={styles.footer}
      />
      {stepIndex === 0 && <SignOutLink />}
    </Screen>
  );
}

/** Lets someone who signed in with the wrong account get out of onboarding. */
function SignOutLink() {
  const signOut = useSignOut();
  const confirm = () =>
    Alert.alert('Sign out?', 'Your answers so far will be cleared.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () =>
          signOut.mutate(undefined, {
            // The draft holds this person's name and age: never leave it for the next account.
            onSuccess: () => useOnboardingDraft.getState().reset(),
            onError: () => Alert.alert("Couldn't sign out", 'Check your connection and try again.'),
          }),
      },
    ]);
  return <Button variant="ghost" title="Not you? Sign out" loading={signOut.isPending} onPress={confirm} />;
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  backSlot: { width: minTouch, height: minTouch },
  step: { gap: spacing.xl },
  copy: { gap: spacing.sm },
  footer: { marginTop: 'auto' },
});
