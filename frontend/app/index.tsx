import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Redirect } from 'expo-router';
import { useApp } from '@/src/contexts/AppContext';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { Theme } from '@/src/theme';

export default function Index() {
  const { booting, user } = useApp();
  if (booting) {
    return (
      <ScreenGradient>
        <View style={styles.center}><ActivityIndicator color={Theme.primary} size="large" /></View>
      </ScreenGradient>
    );
  }
  if (!user) return <Redirect href="/auth/login" />;
  // Role-based routing
  if (user.role === 'delivery') return <Redirect href={'/driver' as any} />;
  if (user.role === 'admin') return <Redirect href={'/admin/command-center' as any} />;
  if (user.role === 'doctor' || user.role === 'lab' || user.role === 'radiology' || user.role === 'home_care' || user.role === 'provider' || user.role === 'pharmacy' || user.role === 'hospital') return <Redirect href={'/(provider)/jobs' as any} />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
