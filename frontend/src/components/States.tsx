import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Theme } from '@/src/theme';
import { t } from '@/src/i18n';
import { PrimaryButton } from './PrimaryButton';

export function LoadingState({ label }: { label?: string }) {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={Theme.primary} size="large" />
      <Text style={styles.label}>{label ?? t('common.loading')}</Text>
    </View>
  );
}

export function EmptyState({ icon = '✨', title, subtitle, action }: { icon?: string; title: string; subtitle?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      {!!action && <View style={{ marginTop: 18 }}><PrimaryButton title={action.label} onPress={action.onPress} /></View>}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.icon}>⚠️</Text>
      <Text style={styles.title}>{t('common.error')}</Text>
      {!!message && <Text style={styles.subtitle}>{message}</Text>}
      {!!onRetry && <View style={{ marginTop: 18 }}><PrimaryButton title={t('common.retry')} onPress={onRetry} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 40, alignItems: 'center', justifyContent: 'center', minHeight: 240 },
  icon: { fontSize: 56, marginBottom: 14 },
  title: { color: Theme.text, fontWeight: '800', fontSize: 17, textAlign: 'center' },
  subtitle: { color: Theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  label: { color: Theme.textMuted, marginTop: 12, fontSize: 13 },
});
