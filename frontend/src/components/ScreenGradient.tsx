import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/src/theme';

/** Calm light backdrop with a faint sky-tint gradient (medical/health). Reactive to theme. */
export function ScreenGradient({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <LinearGradient colors={theme.bgGradient as any} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {/* subtle accent blobs */}
      <View style={{ position: 'absolute', width: 280, height: 280, borderRadius: 999, top: -100, left: -60, backgroundColor: theme.mode === 'dark' ? 'rgba(34,211,238,0.06)' : 'rgba(14,165,233,0.08)' }} />
      <View style={{ position: 'absolute', width: 280, height: 280, borderRadius: 999, bottom: -120, right: -80, backgroundColor: theme.mode === 'dark' ? 'rgba(52,211,153,0.05)' : 'rgba(16,185,129,0.07)' }} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
