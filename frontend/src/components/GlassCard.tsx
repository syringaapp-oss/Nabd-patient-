import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { BlurView } from 'expo-blur';
import { Theme } from '@/src/theme';

type Props = { children: React.ReactNode; style?: StyleProp<ViewStyle>; intensity?: number; tint?: 'light' | 'dark' | 'default' };

export function GlassCard({ children, style, intensity = 30, tint = 'dark' }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <BlurView intensity={intensity} tint={tint} style={StyleSheet.absoluteFill} />
      <View style={styles.tint} />
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: Theme.rL, overflow: 'hidden', borderWidth: 1, borderColor: Theme.border, backgroundColor: 'rgba(255,255,255,0.04)' },
  tint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.45)' },
  inner: { padding: 0 },
});
