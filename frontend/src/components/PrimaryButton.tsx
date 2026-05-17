import React from 'react';
import { Text, TouchableOpacity, StyleSheet, ActivityIndicator, View, ViewStyle, StyleProp } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme } from '@/src/theme';

type Variant = 'primary' | 'ghost' | 'danger' | 'mute';
export function PrimaryButton({ title, onPress, loading, disabled, variant = 'primary', icon, style }: { title: string; onPress?: () => void; loading?: boolean; disabled?: boolean; variant?: Variant; icon?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const isPrimary = variant === 'primary';
  return (
    <TouchableOpacity onPress={onPress} disabled={!!loading || !!disabled} activeOpacity={0.85} style={[styles.touch, style]}>
      {isPrimary ? (
        <LinearGradient colors={[Theme.accent, Theme.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.base, disabled && { opacity: 0.5 }]}>
          {loading ? <ActivityIndicator color={Theme.bg} /> : (
            <View style={styles.row}>
              {icon}
              <Text style={styles.textPrimary}>{title}</Text>
            </View>
          )}
        </LinearGradient>
      ) : variant === 'danger' ? (
        <View style={[styles.base, { backgroundColor: Theme.danger }, disabled && { opacity: 0.5 }]}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={[styles.textPrimary, { color: '#fff' }]}>{title}</Text>}
        </View>
      ) : variant === 'mute' ? (
        <View style={[styles.base, { backgroundColor: 'rgba(255,255,255,0.08)' }, disabled && { opacity: 0.5 }]}>
          {loading ? <ActivityIndicator color={Theme.text} /> : <Text style={[styles.textPrimary, { color: Theme.text }]}>{title}</Text>}
        </View>
      ) : (
        <View style={[styles.base, { backgroundColor: 'transparent', borderWidth: 1, borderColor: Theme.border }, disabled && { opacity: 0.5 }]}>
          {loading ? <ActivityIndicator color={Theme.text} /> : <Text style={[styles.textPrimary, { color: Theme.text }]}>{title}</Text>}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touch: { borderRadius: Theme.r, overflow: 'hidden' },
  base: { paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.r, minHeight: 48 },
  textPrimary: { color: Theme.bg, fontWeight: '800', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
