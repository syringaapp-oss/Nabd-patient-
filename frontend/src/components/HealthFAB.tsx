import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle, Sparkles } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';

/**
 * Persistent floating action buttons (Emergency + AI) shown above the tab bar.
 * Visible on Home, Care, Pharmacy, Health tabs (not Profile).
 */
export function HealthFAB({ bottom = 90 }: { bottom?: number }) {
  const router = useRouter();
  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <TouchableOpacity onPress={() => router.push('/coming-soon?svc=ai' as any)} activeOpacity={0.85} style={[styles.fab, styles.fabAI]}>
        <Sparkles color="#fff" size={20} />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => router.push('/emergency')} activeOpacity={0.85} style={[styles.fab, styles.fabSOS]}>
        <AlertTriangle color="#fff" size={22} />
        <Text style={styles.fabLabel}>{t('fab.emergency')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 16, alignItems: 'flex-end', gap: 10 },
  fab: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  fabSOS: { width: 'auto', paddingHorizontal: 18, flexDirection: 'row', gap: 6, backgroundColor: '#EF4444' },
  fabAI: { backgroundColor: '#8B5CF6' },
  fabLabel: { color: '#fff', fontWeight: '900', fontSize: 12 },
});
