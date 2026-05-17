import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme } from '@/src/theme';

/** Full-screen ambient gradient backdrop with two soft glowing orbs (Glassmorphism vibe). */
export function ScreenGradient({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: Theme.bg }}>
      <LinearGradient colors={Theme.bgGradient as any} style={StyleSheet.absoluteFill} />
      <View style={[styles.orb, { top: -120, left: -80, backgroundColor: 'rgba(34,211,238,0.25)' }]} />
      <View style={[styles.orb, { bottom: -150, right: -100, backgroundColor: 'rgba(170,240,209,0.18)' }]} />
      <View style={[styles.orb, { top: 280, right: -60, width: 260, height: 260, backgroundColor: 'rgba(167,139,250,0.12)' }]} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 320, height: 320, borderRadius: 999, opacity: 0.9 },
});
