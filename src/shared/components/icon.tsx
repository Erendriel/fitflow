import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';

import { colors, type ColorToken } from '@/shared/theme';

export type IconName = { ios: SFSymbol; android: AndroidSymbol };

export type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorToken;
};

export function Icon({ name, size = 22, color = 'text' }: IconProps) {
  return <SymbolView name={name} size={size} tintColor={colors[color]} accessible={false} />;
}
