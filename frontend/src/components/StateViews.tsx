/**
 * Reusable error / empty / loading states for any screen.
 * - ErrorState: shows error + retry button
 * - LoadingState: centered spinner
 * - EmptyState: icon + label + optional CTA
 */
import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { AlertTriangle, RefreshCcw, Inbox } from 'lucide-react-native';
import { Theme } from '@/src/theme';
import { GlassCard } from './GlassCard';

export function LoadingState({ message }: { message?: string }) {
  return (
    <View style={st.center}>
      <ActivityIndicator color={Theme.primary} size="large" />
      {!!message && <Text style={st.msg}>{message}</Text>}
    </View>
  );
}

export function ErrorState({ message, onRetry, retryLabel = 'إعادة المحاولة' }: { message?: string | null; onRetry?: () => void; retryLabel?: string }) {
  const text = (message || '').toString();
  const isNetwork = /Network|fetch|connection|timed?out|503|502/i.test(text);
  const isAuth = /401|Unauthorized|expired|token/i.test(text);
  const friendly = isAuth ? 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً' : (isNetwork ? 'فشل الاتصال بالسيرفر، تحقق من الانترنت' : (text || 'حدث خطأ غير متوقع'));
  return (
    <View style={st.center}>
      <GlassCard style={st.card}>
        <View style={st.iconBox}><AlertTriangle color={Theme.danger} size={32} /></View>
        <Text style={st.title}>تعذر إتمام العملية</Text>
        <Text style={st.body}>{friendly}</Text>
        {!!onRetry && (
          <TouchableOpacity onPress={onRetry} style={st.retry} activeOpacity={0.85}>
            <RefreshCcw color="#fff" size={14} />
            <Text style={st.retryTxt}>{retryLabel}</Text>
          </TouchableOpacity>
        )}
      </GlassCard>
    </View>
  );
}

export function EmptyState({ title, sub, cta, onCta, icon: Icon = Inbox }: { title: string; sub?: string; cta?: string; onCta?: () => void; icon?: any }) {
  return (
    <View style={[st.center, { paddingVertical: 28 }]}>
      <View style={[st.iconBox, { backgroundColor: Theme.bgSoft }]}><Icon color={Theme.textMuted} size={28} /></View>
      <Text style={st.title}>{title}</Text>
      {!!sub && <Text style={st.body}>{sub}</Text>}
      {!!cta && !!onCta && (
        <TouchableOpacity onPress={onCta} style={[st.retry, { backgroundColor: Theme.primary }]}>
          <Text style={st.retryTxt}>{cta}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: Theme.textMuted, marginTop: 12, fontSize: 12 },
  card: { padding: 24, alignItems: 'center', maxWidth: 360 } as any,
  iconBox: { width: 64, height: 64, borderRadius: 32, backgroundColor: Theme.dangerSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  body: { color: Theme.textMuted, fontSize: 12, textAlign: 'center', marginTop: 8, lineHeight: 18 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.danger, marginTop: 16 },
  retryTxt: { color: '#fff', fontSize: 13, fontWeight: '900' },
});
