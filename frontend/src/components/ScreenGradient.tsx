import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme } from '@/src/theme';

/** Calm light backdrop with a faint sky-tint gradient (medical/health). */
export function ScreenGradient({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: Theme.bg }}>
      <LinearGradient colors={Theme.bgGradient as any} style={StyleSheet.absoluteFill} />
      {/* subtle accent blobs */}
      <View style={[styles.orb, { top: -100, left: -60, backgroundColor: 'rgba(14,165,233,0.08)' }]} />
      <View style={[styles.orb, { bottom: -120, right: -80, backgroundColor: 'rgba(16,185,129,0.07)' }]} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ orb: { position: 'absolute', width: 280, height: 280, borderRadius: 999 } });
