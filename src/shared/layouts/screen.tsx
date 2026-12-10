import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing } from '@/shared/theme';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  refreshControl?: ReactElement<RefreshControlProps>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboard?: boolean;
  /** 'automatic' under a native large-title header so the title collapses on scroll (iOS). */
  contentInsetAdjustmentBehavior?: 'automatic' | 'never';
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
  refreshControl,
  contentContainerStyle,
  keyboard = false,
  contentInsetAdjustmentBehavior,
}: ScreenProps) {
  const content = [styles.content, padded && styles.padded, contentContainerStyle];
  const body = scroll ? (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={content}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior={contentInsetAdjustmentBehavior}
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, content]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {keyboard ? (
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.lg },
  padded: { padding: spacing.lg },
});
