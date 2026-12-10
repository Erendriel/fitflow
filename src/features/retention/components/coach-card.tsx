import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { CoachArt, COACHES } from '@/features/coach';
import { Card, Icon, Skeleton, Text } from '@/shared/components';
import { colors, motion, radius, spacing } from '@/shared/theme';

import { useCoachState, type CoachState } from '../hooks/use-coach-state';
import { MOOD_LINES } from '../services/mood';

const FIGURE = 140;
const DOT = spacing.md;

/** Home's companion: the coach, their line, this week's progress, streak, shields and any open Comeback Quest. */
export function CoachCard() {
  const { data } = useCoachState();
  // Data comes from local sessions, so pending is short; the skeleton keeps the layout from jumping.
  if (!data) return <Skeleton height={FIGURE + spacing.xxxl * 2} radius={radius.md} />;
  return <CoachCardContent state={data} />;
}

function CoachCardContent({ state }: { state: CoachState }) {
  const { coach, mood, physique, outfit, band, streak, weekCount, weekTarget } = state;
  const name = COACHES[coach].name;
  const line = useLineCycle(state);
  const { bounceStyle, bounce } = useBounce();

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${mood === 'gone' ? 'gone' : mood}`}
          accessibilityHint="Plays a reaction and shows another line"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            bounce();
            line.next();
          }}
          style={styles.figure}>
          <Animated.View style={bounceStyle}>
            <CoachArt
              coach={coach}
              mood={mood}
              physique={physique}
              outfit={outfit}
              band={band}
              variant="full"
              size={FIGURE}
            />
          </Animated.View>
        </Pressable>
        <View style={styles.bubble} accessibilityLiveRegion="polite">
          <View style={styles.speaker}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <CoachArt
                coach={coach}
                mood={mood}
                outfit={outfit}
                band={band}
                variant="bust"
                size={PORTRAIT}
              />
            </View>
            <Text variant="caption" color="primary" style={styles.bold}>
              {name}
            </Text>
          </View>
          <Text>{line.text}</Text>
        </View>
      </View>

      <WeekDots count={weekCount} target={weekTarget} />

      <View style={styles.facts}>
        <Fact
          icon={{ ios: 'flame.fill', android: 'local_fire_department' }}
          label={`${streak.current}-week streak`}
        />
        <Fact
          icon={{ ios: 'shield.fill', android: 'shield' }}
          label={`${streak.shieldsHeld} ${streak.shieldsHeld === 1 ? 'shield' : 'shields'}`}
        />
      </View>

      {streak.comeback && <ComebackBanner {...streak.comeback} />}
    </Card>
  );
}

/** Tapping the coach steps through the mood's lines, starting from today's. */
function useLineCycle({ coach, mood, line }: CoachState) {
  const [step, setStep] = useState(0);
  const lines = MOOD_LINES[coach][mood];
  const start = Math.max(0, lines.indexOf(line));
  return {
    text: step === 0 ? line : lines[(start + step) % lines.length],
    next: () => setStep((s) => s + 1),
  };
}

function useBounce() {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const bounce = () => {
    if (reduced) return;
    scale.set(
      withSequence(
        withTiming(1.1, { duration: motion.fast }),
        withSpring(1, { dampingRatio: 0.4, duration: motion.slow }),
      ),
    );
  };
  return { bounce, bounceStyle: useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] })) };
}

function WeekDots({ count, target }: { count: number; target: number }) {
  return (
    <View style={styles.week} accessible accessibilityLabel={`${count} of ${target} workouts this week`}>
      <View style={styles.dots}>
        {Array.from({ length: target }, (_, i) => (
          <View key={i} style={[styles.dot, i < count && styles.dotOn]} />
        ))}
      </View>
      <Text variant="caption">
        {count >= target ? 'Weekly target hit' : `${count} of ${target} this week`}
      </Text>
    </View>
  );
}

function Fact({ icon, label }: { icon: Parameters<typeof Icon>[0]['name']; label: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={label}>
      <Icon name={icon} size={16} color="primary" />
      <Text variant="label">{label}</Text>
    </View>
  );
}

function ComebackBanner({ needed, done, daysLeft }: NonNullable<CoachState['streak']['comeback']>) {
  const left = Math.max(0, needed - done);
  return (
    <View style={styles.banner} accessibilityRole="summary">
      <Icon
        name={{ ios: 'arrow.uturn.backward.circle.fill', android: 'restart_alt' }}
        size={22}
        color="onPrimary"
      />
      <View style={styles.flex}>
        <Text variant="label" color="onPrimary">
          Comeback Quest · {done}/{needed}
        </Text>
        <Text variant="caption" color="onPrimary">
          {left === 0
            ? 'Streak saved. Nice comeback.'
            : `${left} more ${left === 1 ? 'workout' : 'workouts'} in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to save your streak.`}
        </Text>
      </View>
    </View>
  );
}

// The body tells the physique (thin → skeleton); the face in the bubble tells the mood.
// Next to the 140 pt figure a phone leaves ~140 pt inside the bubble, so the portrait sits above the name.
const PORTRAIT = 120;

const styles = StyleSheet.create({
  speaker: { alignItems: 'center', gap: spacing.xs },
  card: { gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  figure: { minWidth: FIGURE, minHeight: FIGURE, alignItems: 'center', justifyContent: 'center' },
  bubble: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    borderBottomLeftRadius: radius.sm / 2, // the bubble's tail points at the coach
    backgroundColor: colors.surfaceRaised,
  },
  bold: { fontWeight: '700' },
  week: { gap: spacing.sm },
  dots: { flexDirection: 'row', gap: spacing.sm },
  dot: { flex: 1, height: DOT, borderRadius: radius.full, backgroundColor: colors.surfaceRaised },
  dotOn: { backgroundColor: colors.primary },
  facts: { flexDirection: 'row', gap: spacing.xl },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + spacing.xs / 2 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  flex: { flex: 1, gap: spacing.xs / 2 },
});
