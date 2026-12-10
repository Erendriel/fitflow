import * as Haptics from 'expo-haptics';
import { Alert, Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/shared/components';
import { usePressScale } from '@/shared/components/use-press-scale';
import { hitSlop, minTouch } from '@/shared/theme';

import { useFavorites, useToggleFavorite } from '../hooks/use-favorites';
import { heartFillIcon, heartIcon } from './category-icons';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type FavoriteToggleProps = { selected: boolean; onToggle: () => void };

export function FavoriteToggle({ selected, onToggle }: FavoriteToggleProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.88);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={selected ? 'Remove from favorites' : 'Add to favorites'}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onToggle();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={hitSlop}
      style={[styles.base, animatedStyle]}>
      <Icon name={selected ? heartFillIcon : heartIcon} size={22} color={selected ? 'primary' : 'text'} />
    </AnimatedPressable>
  );
}

/** Connected toggle for one exercise. */
export function FavoriteButton({ exerciseId }: { exerciseId: string }) {
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const selected = favorites.data?.has(exerciseId) ?? false;
  return (
    <FavoriteToggle
      selected={selected}
      onToggle={() =>
        toggle.mutate(
          { exerciseId, favorite: !selected },
          { onError: () => Alert.alert("Couldn't update favorites", 'Check your connection and try again.') },
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  base: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
