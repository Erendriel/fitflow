import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/shared/components';
import { colors, motion } from '@/shared/theme';

import type { Exercise } from '../schemas';
import { categoryIcons } from './category-icons';

export type ExerciseImageProps = {
  exercise: Pick<Exercise, 'image_url' | 'category'>;
  iconSize: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Photo with a category glyph underneath: the glyph is the loading placeholder and the
 * fallback when there is no image or it fails to load. Decorative for screen readers.
 */
export function ExerciseImage({ exercise, iconSize, style }: ExerciseImageProps) {
  const [failed, setFailed] = useState(false);
  const showPhoto = !!exercise.image_url && !failed;
  return (
    <View style={[styles.frame, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name={categoryIcons[exercise.category]} size={iconSize} color="secondary" />
      {showPhoto && (
        <Image
          source={exercise.image_url}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={motion.base}
          cachePolicy="disk"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
});
