import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Badge, Icon, Text, type IconName } from '@/shared/components';
import { cardStyle } from '@/shared/components/card';
import { colors, minTouch, motion, radius, spacing } from '@/shared/theme';

import type { Achievement, AchievementCode } from '../services/achievements';

export const ACHIEVEMENT_ICONS: Record<AchievementCode, IconName> = {
  first_step: { ios: 'figure.walk', android: 'directions_walk' },
  consistency: { ios: 'calendar', android: 'calendar_month' },
  one_week_strong: { ios: 'flame.fill', android: 'local_fire_department' },
  getting_stronger: { ios: 'dumbbell.fill', android: 'fitness_center' },
  dedicated: { ios: 'trophy.fill', android: 'emoji_events' },
};

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export const achievementStatus = (a: Achievement) =>
  a.unlocked ? `Unlocked ${formatDate(a.unlockedAt!)}` : `Locked · ${a.progress.current}/${a.progress.target}`;

export function AchievementsGrid({ achievements }: { achievements: readonly Achievement[] }) {
  const [open, setOpen] = useState<AchievementCode | null>(null);
  return (
    <View style={styles.grid}>
      {achievements.map((a) => (
        <AchievementTile
          key={a.code}
          achievement={a}
          expanded={open === a.code}
          onPress={() => {
            void Haptics.selectionAsync();
            setOpen(open === a.code ? null : a.code);
          }}
        />
      ))}
    </View>
  );
}

function AchievementTile({ achievement: a, expanded, onPress }: { achievement: Achievement; expanded: boolean; onPress: () => void }) {
  const status = achievementStatus(a);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${a.title}, ${status}`}
      accessibilityHint={expanded ? 'Hides the requirement' : 'Shows the requirement'}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, expanded && styles.tileExpanded, pressed && styles.pressed]}>
      <View style={styles.row}>
        <View style={[styles.icon, a.unlocked && styles.iconUnlocked]}>
          <Icon name={ACHIEVEMENT_ICONS[a.code]} size={22} color={a.unlocked ? 'onPrimary' : 'textMuted'} />
        </View>
        <View style={styles.copy}>
          <Text variant="label" color={a.unlocked ? 'text' : 'textMuted'}>
            {a.title}
          </Text>
          <Badge label={a.unlocked ? 'Unlocked' : `${a.progress.current}/${a.progress.target}`} tone={a.unlocked ? 'success' : 'neutral'} />
        </View>
      </View>
      {expanded && (
        <Animated.View entering={FadeIn.duration(motion.base)} style={styles.detail}>
          <Text>{a.requirement}</Text>
          <ProgressBar value={a.progress.current / a.progress.target} />
          <Text variant="caption">{status}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

function ProgressBar({ value }: { value: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.min(1, value) * 100)}%` }]} />
    </View>
  );
}

const ICON = spacing.xxxl - spacing.sm;

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  tile: { ...cardStyle, minHeight: minTouch, gap: spacing.md },
  tileExpanded: { backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnlocked: { backgroundColor: colors.primary },
  copy: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  detail: { gap: spacing.sm },
  track: { height: spacing.xs + 2, borderRadius: radius.full, backgroundColor: colors.bg, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
});
