import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';
import { useProvider } from '@/src/contexts/ProviderContext';

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { onLoggedIn } = useProvider();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !pw) { Alert.alert('خطأ', 'أدخل البيانات'); return; }
    setLoading(true);
    try {
      const res: any = await providerApi.auth.login({ email: email.toLowerCase().trim(), password: pw });
      await onLoggedIn(res.token, res.account);
      router.replace('/(provider)' as any);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>تسجيل دخول مقدم خدمة</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.lbl}>البريد الإلكتروني</Text>
          <GlassCard style={styles.fieldBox}>
            <Mail color={Theme.textMuted} size={16} />
            <TextInput value={email} onChangeText={setEmail} placeholder="example@domain.com" placeholderTextColor={Theme.textSubtle} keyboardType="email-address" autoCapitalize="none" style={styles.input} />
          </GlassCard>
          <Text style={styles.lbl}>كلمة المرور</Text>
          <GlassCard style={styles.fieldBox}>
            <Lock color={Theme.textMuted} size={16} />
            <TextInput value={pw} onChangeText={setPw} placeholder="********" placeholderTextColor={Theme.textSubtle} secureTextEntry={!show} style={styles.input} />
            <TouchableOpacity onPress={() => setShow(!show)} hitSlop={10}>{show ? <EyeOff color={Theme.textMuted} size={16} /> : <Eye color={Theme.textMuted} size={16} />}</TouchableOpacity>
          </GlassCard>
          <View style={{ height: 16 }} />
          <PrimaryButton title={loading ? '...' : 'دخول'} onPress={submit} disabled={loading} />
          <TouchableOpacity onPress={() => router.push('/(provider)/auth/select-type' as any)} style={{ alignItems: 'center', marginTop: 14 }}><Text style={{ color: Theme.primary, fontWeight: '700', fontSize: 12 }}>مستخدم جديد؟ سجّل كمقدم خدمة</Text></TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  lbl: { color: Theme.text, fontWeight: '900', fontSize: 12, marginTop: 12, marginBottom: 6 },
  fieldBox: { padding: 4, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, color: Theme.text, fontSize: 13, paddingVertical: 12, textAlign: 'right' },
});
