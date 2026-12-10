import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { CoachArt, CoachPicker, COACHES, OUTFITS } from '@/features/coach';
import { useCoachChoice, useSetCoach, useShop } from '@/features/retention/hooks/use-economy';
import type { CoachChoice } from '@/infrastructure/repositories/economy-repository';
import { Button, Chip, ErrorState, SectionHeader, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { radius, spacing } from '@/shared/theme';

import { bandFromCode, outfitFromCode, rewardErrorCopy, shopSections } from '../services/shop';

const FIGURE = 220;

/** Pick Gymbro or Gymsis and dress them in owned cosmetics, with a live preview. */
export function LockerScreen() {
  const choice = useCoachChoice();
  const shop = useShop();
  const setCoach = useSetCoach();

  if (choice.isPending || shop.isPending) {
    return (
      <Screen edges={[]} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Skeleton height={FIGURE} radius={radius.md} />
        <Skeleton height={180} radius={radius.md} />
      </Screen>
    );
  }
  if (choice.isError || shop.isError) {
    return (
      <Screen edges={[]} scroll={false}>
        <ErrorState
          message="We couldn't load your coach."
          onRetry={() => void Promise.all([choice.refetch(), shop.refetch()])}
        />
      </Screen>
    );
  }

  const { coach, coach_outfit, coach_band } = choice.data;
  const owned = shop.data.items.filter((i) => shop.data.owned.includes(i.id));
  const sections = shopSections(owned);
  const outfits = sections.find((s) => s.key === 'outfits')?.items ?? [];
  const bands = sections.find((s) => s.key === 'bands')?.items ?? [];

  // Optimistic in useSetCoach: the preview changes at once and rolls back on failure.
  const update = (patch: Partial<CoachChoice>) =>
    setCoach.mutate(patch, {
      onError: (e) => {
        const copy = rewardErrorCopy(e);
        Alert.alert(copy.title, copy.message);
      },
    });

  return (
    <Screen edges={[]} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View
        style={styles.preview}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${COACHES[coach].name} wearing ${OUTFITS[outfitFromCode(coach_outfit)].title}`}>
        <CoachArt
          variant="full"
          coach={coach}
          mood="hyped"
          outfit={outfitFromCode(coach_outfit)}
          band={bandFromCode(coach_band)}
          size={FIGURE}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Coach" />
        <CoachPicker value={coach} onChange={(next) => next !== coach && update({ coach: next })} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Outfit" />
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip
            label={OUTFITS.starter.title}
            accessibilityRole="radio"
            selected={coach_outfit === null}
            onPress={() => coach_outfit !== null && update({ coach_outfit: null })}
          />
          {outfits.map((item) => (
            <Chip
              key={item.id}
              label={OUTFITS[outfitFromCode(item.code)].title}
              accessibilityRole="radio"
              selected={coach_outfit === item.code}
              onPress={() => coach_outfit !== item.code && update({ coach_outfit: item.code })}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Sweatband" />
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip
            label="Default"
            accessibilityRole="radio"
            selected={coach_band === null}
            onPress={() => coach_band !== null && update({ coach_band: null })}
          />
          {bands.map((item) => (
            <Chip
              key={item.id}
              label={item.title}
              accessibilityRole="radio"
              selected={coach_band === item.code}
              onPress={() => coach_band !== item.code && update({ coach_band: item.code })}
            />
          ))}
        </View>
      </View>

      {(outfits.length === 0 || bands.length === 0) && (
        <Text variant="caption">Outfits and sweatbands you buy show up here.</Text>
      )}
      <Button title="Get more in the shop" variant="secondary" onPress={() => router.push('/shop')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  preview: { alignItems: 'center' },
  section: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
