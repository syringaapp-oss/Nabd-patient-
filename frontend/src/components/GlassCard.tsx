import React from 'react';
import { View, ViewStyle, StyleProp, Platform } from 'react-native';
import { useTheme } from '@/src/theme';

type Props = { children: React.ReactNode; style?: StyleProp<ViewStyle>; elevated?: boolean };

/**
 * Primary card — reactive to theme. White surface in light, deep panel in dark.
 */
export function GlassCard({ children, style, elevated = true }: Props) {
  const { theme } = useTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: theme.surface,
    borderRadius: theme.rL,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  };
  const elevatedStyle: ViewStyle = elevated
    ? (Platform.select({
        web: { boxShadow: theme.mode === 'dark' ? '0 2px 12px rgba(0,0,0,0.4)' : '0 2px 12px rgba(15,23,42,0.06)' } as any,
        default: {
          shadowColor: theme.mode === 'dark' ? '#000' : '#0F172A',
          shadowOpacity: theme.mode === 'dark' ? 0.35 : 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        },
      }) as any)
    : {};
  return <View style={[baseStyle, elevatedStyle, style]}>{children}</View>;
}
