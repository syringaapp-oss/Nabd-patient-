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

export default function Register() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { register } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+966');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const onSubmit = async () => {
    if (!name.trim() || phone.length < 8 || password.length < 6) {
      setErr(t('auth.invalid_credentials')); return;
    }
    setErr(''); setBusy(true);
    try {
      await register({ full_name: name.trim(), phone: phone.trim(), password });
      router.replace('/(tabs)/home');
    } catch (e: any) { setErr(e?.message || t('common.error')); }
    finally { setBusy(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>{t('auth.register')}</Text>
          <Text style={styles.tag}>{t('auth.welcome')}</Text>
          <GlassCard style={{ padding: 22, marginTop: 24 }}>
            <Text style={styles.label}>{t('auth.full_name')}</Text>
            <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} value={name} onChangeText={setName} placeholder="…" placeholderTextColor={Theme.textSubtle} />
            <Text style={styles.label}>{t('auth.phone')}</Text>
            <TextInput style={[styles.input, { textAlign: 'left' }]} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholderTextColor={Theme.textSubtle} />
            <Text style={styles.label}>{t('auth.password')}</Text>
            <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" placeholderTextColor={Theme.textSubtle} />
            {!!err && <Text style={styles.err}>{err}</Text>}
            <View style={{ marginTop: 18 }}>
              <PrimaryButton title={t('auth.register')} onPress={onSubmit} loading={busy} />
            </View>
            <TouchableOpacity onPress={() => router.replace('/auth/login')} style={{ marginTop: 18 }}>
              <Text style={styles.linkText}>{t('auth.have_account')} <Text style={{ color: Theme.accent, fontWeight: '800' }}>{t('auth.login')}</Text></Text>
            </TouchableOpacity>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20 },
  brand: { color: Theme.text, fontWeight: '900', fontSize: 28, textAlign: 'center' },
  tag: { color: Theme.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center' },
  label: { color: Theme.textMuted, fontSize: 12, marginBottom: 6, marginTop: 8 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: Theme.border, borderWidth: 1, borderRadius: Theme.r, paddingHorizontal: 14, paddingVertical: 12, color: Theme.text, fontSize: 15 },
  err: { color: Theme.danger, fontSize: 12, marginTop: 12, textAlign: 'center' },
  linkText: { color: Theme.textMuted, fontSize: 13, textAlign: 'center' },
});
