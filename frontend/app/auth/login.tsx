import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/src/contexts/AppContext';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { showGlobalToast } from '@/src/components/Toast';

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login, guestLogin } = useApp();
  const [phone, setPhone] = useState('+966509999999');
  const [password, setPassword] = useState('Test@123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const onSubmit = async () => {
    if (!phone.trim() || !password.trim()) {
      setErr('الرجاء إدخال رقم الجوال وكلمة المرور');
      try { showGlobalToast('بيانات الدخول ناقصة', 'error'); } catch {}
      return;
    }
    setErr(''); setBusy(true);
    try {
      // eslint-disable-next-line no-console
      console.log('[login] submitting…', { phone: phone.trim() });
      const user: any = await login(phone.trim(), password);
      // eslint-disable-next-line no-console
      console.log('[login] success role=', user?.role);
      try { showGlobalToast('تم تسجيل الدخول', 'success'); } catch {}
      const role = (user?.role || 'patient').toLowerCase();
      if (role === 'admin') router.replace('/admin/command-center' as any);
      else if (role === 'doctor' || role === 'lab' || role === 'radiology' || role === 'home_care' || role === 'provider') router.replace('/(provider)/jobs' as any);
      else if (role === 'pharmacy' || role === 'hospital') router.replace('/(provider)/jobs' as any);
      else if (role === 'delivery') router.replace('/driver' as any);
      else router.replace('/(tabs)' as any);
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.warn('[login] failed:', e?.status, e?.message);
      const msg = e?.status === 401 ? 'بيانات الدخول غير صحيحة' : (e?.message || t('auth.invalid_credentials'));
      setErr(msg);
      try { showGlobalToast(msg, 'error'); } catch {}
    } finally { setBusy(false); }
  };
  const onGuest = async () => {
    setErr(''); setBusy(true);
    try {
      await guestLogin();
      try { showGlobalToast('دخول كزائر', 'success'); } catch {}
      router.replace('/(tabs)');
    }
    catch (e: any) {
      const msg = e?.message || t('common.error');
      setErr(msg);
      try { showGlobalToast(msg, 'error'); } catch {}
    }
    finally { setBusy(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <View style={styles.logo}><Text style={styles.logoEmoji}>💚</Text></View>
            <Text style={styles.brand}>{t('app.name')}</Text>
            <Text style={styles.tag}>{t('app.tagline')}</Text>
          </View>
          <GlassCard style={{ padding: 22 }}>
            <Text style={styles.title}>{t('auth.login')}</Text>
            <Text style={styles.label}>البريد الإلكتروني أو رقم الجوال</Text>
            <TextInput
              style={[styles.input, { textAlign: 'left' }]}
              value={phone}
              onChangeText={setPhone}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="email@example.com أو +966..."
              placeholderTextColor={Theme.textSubtle}
            />
            <Text style={styles.label}>{t('auth.password')}</Text>
            <TextInput
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={Theme.textSubtle}
            />
            {!!err && <Text style={styles.err}>{err}</Text>}
            <View style={{ marginTop: 18 }}>
              <PrimaryButton title={busy ? 'جاري الدخول…' : t('auth.login')} onPress={onSubmit} loading={busy} />
            </View>
            <View style={{ marginTop: 10 }}>
              <PrimaryButton title={t('auth.guest')} variant="mute" onPress={onGuest} loading={busy} />
            </View>
            <TouchableOpacity onPress={() => router.push('/auth/register')} style={{ marginTop: 18 }}>
              <Text style={styles.linkText}>{t('auth.no_account')} <Text style={{ color: Theme.accent, fontWeight: '800' }}>{t('auth.register')}</Text></Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/role-select' as any)} style={{ marginTop: 14 }}>
              <Text style={[styles.linkText, { fontSize: 11, color: Theme.textMuted }]}>أنا مزوّد خدمة أو مسؤول؟ <Text style={{ color: Theme.accent, fontWeight: '800' }}>تبديل الوضع</Text></Text>
            </TouchableOpacity>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20 },
  logo: { width: 86, height: 86, borderRadius: 28, backgroundColor: 'rgba(170,240,209,0.12)', borderWidth: 1, borderColor: 'rgba(170,240,209,0.3)', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  logoEmoji: { fontSize: 38 },
  brand: { color: Theme.text, fontWeight: '900', fontSize: 32, letterSpacing: 0.5 },
  tag: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
  title: { color: Theme.text, fontWeight: '800', fontSize: 18, marginBottom: 14, textAlign: 'center' },
  label: { color: Theme.textMuted, fontSize: 12, marginBottom: 6, marginTop: 8 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: Theme.border, borderWidth: 1, borderRadius: Theme.r, paddingHorizontal: 14, paddingVertical: 12, color: Theme.text, fontSize: 15 },
  err: { color: Theme.danger, fontSize: 12, marginTop: 12, textAlign: 'center' },
  linkText: { color: Theme.textMuted, fontSize: 13, textAlign: 'center' },
});
