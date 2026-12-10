import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors, type, type ColorToken, type TypeVariant } from '@/shared/theme';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  color?: ColorToken;
};

export function Text({ variant = 'body', color, style, ...rest }: TextProps) {
  return <RNText {...rest} style={[type[variant], color && { color: colors[color] }, style]} />;
}
