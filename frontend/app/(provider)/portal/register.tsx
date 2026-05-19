import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { useProvider } from '@/src/contexts/ProviderContext';
import { providerApi, PROVIDER_TYPES } from '@/src/api/provider';

export default function Register() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { pending, setPending } = useProvider();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const providerTypeMeta = PROVIDER_TYPES.find((p) => p.key === pending.provider_type);

  const submit = async () => {
    if (!pending.provider_type) { Alert.alert('خطأ', 'يرجى اختيار نوع الخدمة أولاً'); router.replace('/(provider)/portal/select-type' as any); return; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { Alert.alert('خطأ', 'بريد إلكتروني غير صحيح'); return; }
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) { Alert.alert('خطأ', 'كلمة المرور يجب أن تحتوي على 8 خانات على الأقل وتتضمن حروفاً وأرقاماً'); return; }
    if (pw !== pw2) { Alert.alert('خطأ', 'كلمات المرور غير متطابقة'); return; }
    setLoading(true);
    try {
      const res: any = await providerApi.auth.register({ email: email.toLowerCase().trim(), password: pw, confirm_password: pw2, provider_type: pending.provider_type });
      setPending({ email: res.account.email });
      router.push('/(provider)/portal/verify-otp' as any);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>إنشاء حساب</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          {providerTypeMeta && (
            <GlassCard style={{ padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: Theme.textMuted, fontSize: 12 }}>نوع الخدمة:</Text>
              <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{providerTypeMeta.name_ar}</Text>
              <TouchableOpacity onPress={() => router.replace('/(provider)/portal/select-type' as any)} style={{ marginLeft: 'auto' }}><Text style={{ color: Theme.primary, fontSize: 11, fontWeight: '700' }}>تغيير</Text></TouchableOpacity>
            </GlassCard>
          )}
          <Text style={styles.lbl}>البريد الإلكتروني</Text>
          <GlassCard style={styles.fieldBox}>
            <Mail color={Theme.textMuted} size={16} />
            <TextInput value={email} onChangeText={setEmail} placeholder="example@domain.com" placeholderTextColor={Theme.textSubtle} keyboardType="email-address" autoCapitalize="none" style={styles.input} />
          </GlassCard>
          <Text style={styles.lbl}>كلمة المرور</Text>
          <GlassCard style={styles.fieldBox}>
            <Lock color={Theme.textMuted} size={16} />
            <TextInput value={pw} onChangeText={setPw} placeholder="8 خانات على الأقل + حروف وأرقام" placeholderTextColor={Theme.textSubtle} secureTextEntry={!show} style={styles.input} />
            <TouchableOpacity onPress={() => setShow(!show)} hitSlop={10}>{show ? <EyeOff color={Theme.textMuted} size={16} /> : <Eye color={Theme.textMuted} size={16} />}</TouchableOpacity>
          </GlassCard>
          <Text style={styles.lbl}>تأكيد كلمة المرور</Text>
          <GlassCard style={styles.fieldBox}>
            <Lock color={Theme.textMuted} size={16} />
            <TextInput value={pw2} onChangeText={setPw2} placeholder="أعد كتابة كلمة المرور" placeholderTextColor={Theme.textSubtle} secureTextEntry={!show} style={styles.input} />
          </GlassCard>
          <View style={{ height: 18 }} />
          <PrimaryButton title={loading ? 'جارٍ التسجيل...' : 'إنشاء حساب'} onPress={submit} disabled={loading} />
          <Text style={styles.note}>بإنشائك للحساب فإنك توافق على الشروط وسياسة الخصوصية الخاصة بمقدمي الخدمة في نبض.</Text>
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
  note: { color: Theme.textMuted, fontSize: 11, marginTop: 14, textAlign: 'center', lineHeight: 18 },
});
