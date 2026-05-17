import React from 'react';
import { Text, TouchableOpacity, StyleSheet, ActivityIndicator, View, ViewStyle, StyleProp, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme } from '@/src/theme';

type Variant = 'primary' | 'ghost' | 'danger' | 'mute';
export function PrimaryButton({ title, onPress, loading, disabled, variant = 'primary', icon, style }: { title: string; onPress?: () => void; loading?: boolean; disabled?: boolean; variant?: Variant; icon?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  if (variant === 'primary') {
    return (
      <TouchableOpacity onPress={onPress} disabled={!!loading || !!disabled} activeOpacity={0.85} style={[styles.touch, style]}>
        <LinearGradient colors={[Theme.primary, Theme.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.base, styles.shadow, disabled && { opacity: 0.5 }]}>
          {loading ? <ActivityIndicator color="#fff" /> : (
            <View style={styles.row}>
              {icon}
              <Text style={[styles.text, { color: '#fff' }]}>{title}</Text>
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }
  const bg = variant === 'danger' ? Theme.danger : variant === 'mute' ? '#F1F5F9' : 'transparent';
  const fg = variant === 'danger' ? '#fff' : variant === 'mute' ? Theme.text : Theme.text;
  const border = variant === 'ghost' ? Theme.border : 'transparent';
  return (
    <TouchableOpacity onPress={onPress} disabled={!!loading || !!disabled} activeOpacity={0.85} style={[styles.touch, style]}>
      <View style={[styles.base, { backgroundColor: bg, borderWidth: variant === 'ghost' ? 1 : 0, borderColor: border }, disabled && { opacity: 0.5 }]}>
        {loading ? <ActivityIndicator color={fg} /> : (
          <View style={styles.row}>
            {icon}
            <Text style={[styles.text, { color: fg }]}>{title}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touch: { borderRadius: Theme.r, overflow: Platform.OS === 'web' ? 'visible' as any : 'hidden' },
  base: { paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.r, minHeight: 50 },
  shadow: Platform.select({ web: { boxShadow: '0 4px 14px rgba(14,165,233,0.25)' } as any, default: { shadowColor: '#0EA5E9', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 } }) as any,
  text: { fontWeight: '800', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
