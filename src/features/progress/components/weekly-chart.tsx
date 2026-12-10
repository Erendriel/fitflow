import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Line, Rect } from 'react-native-svg';

import { dayToLocalDate, type DayKey } from '@/core/dates';
import { Card, Text } from '@/shared/components';
import { colors, motion, spacing } from '@/shared/theme';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

type Week = { weekStart: DayKey; count: number };

const CHART_HEIGHT = 120;
const BAR_RADIUS = 4;
const GAP_RATIO = 0.45; // share of each slot left empty between bars

const shortDate = (day: DayKey) => dayToLocalDate(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Spoken summary, since the bars themselves carry no text. */
export function weeklyChartLabel(weeks: readonly Week[], target: number | null) {
  const total = weeks.reduce((sum, w) => sum + w.count, 0);
  const list = weeks.map((w, i) => `${i === weeks.length - 1 ? 'this week' : `week of ${shortDate(w.weekStart)}`}: ${w.count}`);
  return `Workouts per week, last ${weeks.length} weeks, ${total} in total${target ? `, goal ${target} per week` : ''}. ${list.join(', ')}.`;
}

export function WeeklyChart({ weeks, target }: { weeks: readonly Week[]; target: number | null }) {
  const [width, setWidth] = useState(0);
  const reducedMotion = useReducedMotion();
  const grow = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    grow.set(reducedMotion ? 1 : withTiming(1, { duration: motion.slow }));
  }, [grow, reducedMotion]);

  const max = Math.max(1, target ?? 0, ...weeks.map((w) => w.count));
  const slot = width / weeks.length;
  const barWidth = slot * (1 - GAP_RATIO);
  const yFor = (v: number) => CHART_HEIGHT - (v / max) * (CHART_HEIGHT - spacing.lg);
  const current = weeks[weeks.length - 1];

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="caption">Workouts per week</Text>
        {target ? <Text variant="caption">Dashed line: goal of {target}</Text> : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={weeklyChartLabel(weeks, target)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.plot}>
        {width > 0 && (
          <Svg width={width} height={CHART_HEIGHT}>
            <Defs>
              {/* Bars extend past the baseline and are clipped, so only their tops are rounded. */}
              <ClipPath id="plot">
                <Rect x={0} y={0} width={width} height={CHART_HEIGHT} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#plot)">
              {weeks.map((w, i) => (
                <Bar
                  key={w.weekStart}
                  x={i * slot + (slot - barWidth) / 2}
                  width={barWidth}
                  top={w.count ? yFor(w.count) : CHART_HEIGHT}
                  highlighted={i === weeks.length - 1}
                  grow={grow}
                />
              ))}
            </G>
            <Line x1={0} x2={width} y1={CHART_HEIGHT - 0.5} y2={CHART_HEIGHT - 0.5} stroke={colors.border} strokeWidth={1} />
            {target ? (
              <Line
                x1={0}
                x2={width}
                y1={yFor(target)}
                y2={yFor(target)}
                stroke={colors.textMuted}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            ) : null}
          </Svg>
        )}
      </View>
      <View style={styles.axis} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text variant="caption">{weeks.length ? shortDate(weeks[0].weekStart) : ''}</Text>
        <Text variant="caption" color="text">
          This week · {current?.count ?? 0}
        </Text>
      </View>
    </Card>
  );
}

function Bar({ x, width, top, highlighted, grow }: { x: number; width: number; top: number; highlighted: boolean; grow: SharedValue<number> }) {
  const animatedProps = useAnimatedProps(() => {
    const y = CHART_HEIGHT - (CHART_HEIGHT - top) * grow.get();
    return { y, height: CHART_HEIGHT - y + BAR_RADIUS };
  });
  return (
    <AnimatedRect
      x={x}
      width={width}
      rx={BAR_RADIUS}
      fill={highlighted ? colors.primary : colors.secondary}
      opacity={highlighted ? 1 : 0.55}
      animatedProps={animatedProps}
    />
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  plot: { height: CHART_HEIGHT },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
