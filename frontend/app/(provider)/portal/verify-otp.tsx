import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Mail, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { useProvider } from '@/src/contexts/ProviderContext';
import { providerApi } from '@/src/api/provider';

export default function VerifyOtp() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { pending, onLoggedIn, account } = useProvider();
  const email = pending.email || account?.email || '';
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(60);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const timer = useRef<any>(null);
  useEffect(() => { timer.current = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000); return () => clearInterval(timer.current); }, []);

  const verify = async () => {
    if (code.length !== 6) { Alert.alert('خطأ', 'الرمز يتكون من 6 أرقام'); return; }
    setVerifying(true);
    try {
      const res: any = await providerApi.auth.verifyEmail({ email, code });
      await onLoggedIn(res.token, res.account);
      router.replace('/(provider)/onboarding/kyc' as any);
    } catch (e: any) {
      const msg = String(e?.message || '');
      const m = msg.match(/(\d+) attempts left/);
      if (m) setAttemptsLeft(parseInt(m[1], 10));
      else if (msg.includes('too many attempts')) setAttemptsLeft(0);
      Alert.alert('خطأ', msg);
    } finally { setVerifying(false); }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    try {
      await providerApi.auth.sendOtp({ email, purpose: 'email_verification' });
      setCooldown(60); setAttemptsLeft(5); setCode('');
      Alert.alert('تمت الإعادة', 'تم إرسال رمز جديد إلى بريدك');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setResending(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>تحقق من البريد</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={{ padding: 20, flex: 1 }}>
          <View style={styles.iconHero}><Mail color={Theme.primary} size={32} /></View>
          <Text style={styles.h1}>تحقق من بريدك</Text>
          <Text style={styles.sub}>أرسلنا رمزاً مكوناً من 6 أرقام إلى</Text>
          <Text style={styles.email}>{email}</Text>
          {attemptsLeft <= 0 && (
            <View style={styles.lockedCard}><AlertTriangle color={Theme.danger} size={18} /><Text style={styles.lockedTxt}>تجاوزت الحد الأقصى للمحاولات. يرجى إعادة إرسال رمز جديد.</Text></View>
          )}
          <View style={{ marginTop: 22 }}>
            <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="------" placeholderTextColor={Theme.textSubtle} keyboardType="number-pad" maxLength={6} editable={attemptsLeft > 0} style={styles.codeInput} />
            <Text style={{ color: Theme.textMuted, textAlign: 'center', fontSize: 11, marginTop: 6 }}>المحاولات المتبقية: {attemptsLeft}/5</Text>
          </View>
          <View style={{ marginTop: 22 }}>
            <PrimaryButton title={verifying ? 'جارٍ التحقق...' : 'تحقق'} onPress={verify} disabled={verifying || code.length !== 6 || attemptsLeft <= 0} />
          </View>
          <TouchableOpacity onPress={resend} disabled={cooldown > 0 || resending} style={{ alignItems: 'center', marginTop: 16 }}>
            <Text style={{ color: cooldown > 0 ? Theme.textSubtle : Theme.primary, fontWeight: '800', fontSize: 13 }}>
              {cooldown > 0 ? `إعادة الإرسال خلال ${cooldown} ثانية` : (resending ? 'جارٍ الإرسال...' : 'إرسال رمز جديد')}
            </Text>
          </TouchableOpacity>
          <Text style={{ color: Theme.textSubtle, textAlign: 'center', fontSize: 10, marginTop: 16, lineHeight: 16 }}>في وضع التطوير: الرمز منشور في سجلات الخادم (LOG_ONLY)\nسيصل فعلياً إلى بريدك في الإنتاج</Text>
        </View>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  iconHero: { width: 72, height: 72, borderRadius: 24, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 12 },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 14, textAlign: 'center' },
  sub: { color: Theme.textMuted, fontSize: 12, textAlign: 'center', marginTop: 6 },
  email: { color: Theme.primary, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  codeInput: { color: Theme.text, fontSize: 28, letterSpacing: 14, textAlign: 'center', paddingVertical: 14, backgroundColor: Theme.bgSoft, borderRadius: 14, fontWeight: '900' },
  lockedCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginTop: 16, backgroundColor: Theme.dangerSoft || '#FEE2E2', borderRadius: 10, borderWidth: 1, borderColor: Theme.danger },
  lockedTxt: { color: Theme.danger, fontSize: 12, fontWeight: '700', flex: 1 },
});
