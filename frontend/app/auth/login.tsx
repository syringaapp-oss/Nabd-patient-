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

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login, guestLogin } = useApp();
  const [phone, setPhone] = useState('+966509999999');
  const [password, setPassword] = useState('Test@123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const onSubmit = async () => {
    setErr(''); setBusy(true);
    try {
      await login(phone.trim(), password);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setErr(e?.message || t('auth.invalid_credentials'));
    } finally { setBusy(false); }
  };
  const onGuest = async () => {
    setErr(''); setBusy(true);
    try { await guestLogin(); router.replace('/(tabs)/home'); }
    catch (e: any) { setErr(e?.message || t('common.error')); }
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
            <Text style={styles.label}>{t('auth.phone')}</Text>
            <TextInput
              style={[styles.input, { textAlign: 'left' }]}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+966 ..."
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
              <PrimaryButton title={t('auth.login')} onPress={onSubmit} loading={busy} />
            </View>
            <View style={{ marginTop: 10 }}>
              <PrimaryButton title={t('auth.guest')} variant="mute" onPress={onGuest} loading={busy} />
            </View>
            <TouchableOpacity onPress={() => router.push('/auth/register')} style={{ marginTop: 18 }}>
              <Text style={styles.linkText}>{t('auth.no_account')} <Text style={{ color: Theme.accent, fontWeight: '800' }}>{t('auth.register')}</Text></Text>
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
