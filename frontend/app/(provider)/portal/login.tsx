import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AtSign, Lock, Eye, EyeOff } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';
import { useProvider } from '@/src/contexts/ProviderContext';
import { useApp } from '@/src/contexts/AppContext';
import { showGlobalToast } from '@/src/components/Toast';

const PROVIDER_ROLES = ['pharmacy', 'lab', 'radiology', 'doctor', 'home_care', 'hospital', 'clinic', 'provider'];

export default function ProviderLogin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { onLoggedIn } = useProvider();
  const { login: unifiedLogin } = useApp();
  const params = useLocalSearchParams<{ role?: string }>();
  const [identifier, setIdentifier] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    if (!identifier.trim() || !pw) { setErr('أدخل البيانات'); return; }
    setLoading(true);
    const isEmail = identifier.includes('@');
    try {
      console.log('[provider-login] submitting…', { kind: isEmail ? 'email' : 'phone' });
      if (isEmail) {
        // Provider portal accounts are email-based (provider-onboarding flow)
        try {
          const res: any = await providerApi.auth.login({ email: identifier.toLowerCase().trim(), password: pw });
          await onLoggedIn(res.token, res.account);
          try { showGlobalToast('تم تسجيل الدخول كمزوّد', 'success'); } catch {}
          router.replace('/(provider)/jobs' as any);
          return;
        } catch (provErr: any) {
          // Fallback: try unified auth (covers admin/hospital staff with provider role)
          console.log('[provider-login] provider-portal failed → trying unified auth', provErr?.message);
        }
      }
      // Unified auth (phone-based pharmacy users + any provider role with phone)
      const user: any = await unifiedLogin(identifier.trim(), pw);
      const role = String(user?.role || '').toLowerCase();
      if (!PROVIDER_ROLES.includes(role)) {
        setErr('هذا الحساب ليس حساب مزوّد. الرجاء استخدام تسجيل دخول المريض.');
        try { showGlobalToast('ليس حساب مزوّد', 'error'); } catch {}
        return;
      }
      try { showGlobalToast('تم تسجيل الدخول كمزوّد', 'success'); } catch {}
      router.replace('/(provider)/jobs' as any);
    } catch (e: any) {
      const msg = e?.status === 401 ? 'بيانات الدخول غير صحيحة' : (e?.message || 'تعذّر تسجيل الدخول');
      setErr(msg);
      try { showGlobalToast(msg, 'error'); } catch {}
    } finally { setLoading(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.replace('/role-select' as any)} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>تسجيل دخول مقدم خدمة</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.lbl}>رقم الجوال أو البريد الإلكتروني</Text>
          <GlassCard style={styles.fieldBox}>
            <AtSign color={Theme.textMuted} size={16} />
            <TextInput value={identifier} onChangeText={setIdentifier} placeholder="+966555000001 أو email@example.com" placeholderTextColor={Theme.textSubtle} keyboardType="default" autoCapitalize="none" autoCorrect={false} style={styles.input} />
          </GlassCard>
          <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 4, textAlign: 'right' }}>الصيدليات تستخدم رقم الجوال • العيادات والمختبرات تستخدم البريد الإلكتروني</Text>
          <Text style={styles.lbl}>كلمة المرور</Text>
          <GlassCard style={styles.fieldBox}>
            <Lock color={Theme.textMuted} size={16} />
            <TextInput value={pw} onChangeText={setPw} placeholder="********" placeholderTextColor={Theme.textSubtle} secureTextEntry={!show} style={styles.input} />
            <TouchableOpacity onPress={() => setShow(!show)} hitSlop={10}>{show ? <EyeOff color={Theme.textMuted} size={16} /> : <Eye color={Theme.textMuted} size={16} />}</TouchableOpacity>
          </GlassCard>
          {!!err && <Text style={styles.err}>{err}</Text>}
          <View style={{ height: 16 }} />
          <PrimaryButton title={loading ? '...' : 'دخول'} onPress={submit} disabled={loading} />
          {loading && <ActivityIndicator color={Theme.primary} style={{ marginTop: 10 }} />}
          <TouchableOpacity onPress={() => router.push('/(provider)/portal/select-type' as any)} style={{ alignItems: 'center', marginTop: 14 }}>
            <Text style={{ color: Theme.primary, fontWeight: '700', fontSize: 12 }}>مستخدم جديد؟ سجّل كمقدم خدمة</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.replace('/role-select' as any)} style={{ alignItems: 'center', marginTop: 8 }}>
            <Text style={{ color: Theme.textMuted, fontSize: 11 }}>تبديل وضع المعاينة</Text>
          </TouchableOpacity>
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
  err: { color: '#ef4444', fontSize: 12, marginTop: 8, textAlign: 'right', fontWeight: '700' },
});
