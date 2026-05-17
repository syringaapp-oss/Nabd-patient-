import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { Theme } from '@/src/theme';

type Props = { children: React.ReactNode; style?: StyleProp<ViewStyle>; elevated?: boolean };

/**
 * Light-mode primary card: clean white surface, soft shadow, subtle border (Apple Health vibe).
 * No blur/glass effect in light mode — it would look noisy.
 */
export function GlassCard({ children, style, elevated = true }: Props) {
  return (
    <View style={[styles.card, elevated && styles.elevated, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Theme.rL,
    borderWidth: 1,
    borderColor: Theme.borderSoft,
  },
  elevated: Platform.select({
    web: { boxShadow: '0 2px 12px rgba(15,23,42,0.06)' } as any,
    default: { shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  }) as any,
});
