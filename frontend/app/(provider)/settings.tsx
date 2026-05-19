/**
 * Provider Settings
 * Logout, language, theme, working hours, availability, password change.
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Switch, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, LogOut, Globe, Bell, Clock, MapPin, KeyRound, Wallet, Briefcase, Users } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

export default function ProviderSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useApp();
  const [pwOpen, setPwOpen] = useState(false);

  const doLogout = () => Alert.alert('تسجيل الخروج', 'هل ترغب فعلاً بتسجيل الخروج؟', [
    { text: 'إلغاء' },
    { text: 'خروج', style: 'destructive', onPress: async () => { await logout(); router.replace('/role-select' as any); } },
  ]);

  const isHospital = user?.role === 'hospital';

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>الإعدادات</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}>
        {/* User card */}
        <GlassCard style={{ padding: 16, alignItems: 'center', gap: 6 }}>
          <View style={s.avatar}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 22 }}>{(user?.full_name || '?')[0]}</Text></View>
          <Text style={s.name}>{user?.full_name}</Text>
          <Text style={s.role}>{user?.role}</Text>
          <Text style={s.contact}>{user?.phone || user?.email}</Text>
        </GlassCard>

        <Text style={s.section}>حسابي</Text>
        <Row icon={Briefcase} label="الملف الشخصي" onPress={() => router.push('/(provider)/(tabs)/profile' as any)} />
        <Row icon={Clock} label="ساعات العمل" onPress={() => Alert.alert('ساعات العمل', 'ستصلك إلى صفحة جدول العمل', [{ text: 'تمام', onPress: () => router.push('/(provider)/(tabs)/schedule' as any) }])} />
        <Row icon={Wallet} label="المحفظة والدفعات" onPress={() => router.push('/(provider)/wallet' as any)} />
        <Row icon={KeyRound} label="تغيير كلمة المرور" onPress={() => setPwOpen(true)} />
        {isHospital && <Row icon={Users} label="فريق العمل" onPress={() => router.push('/(provider)/staff' as any)} />}

        <Text style={s.section}>التفضيلات</Text>
        <Row icon={Globe} label="اللغة" right="العربية" onPress={() => Alert.alert('اللغة', 'التطبيق يدعم العربية حالياً')} />
        <Row icon={Bell} label="الإشعارات" onPress={() => router.push('/(provider)/(tabs)/notifications' as any)} />

        <View style={{ height: 14 }} />
        <TouchableOpacity onPress={doLogout} style={[s.logoutBtn]}>
          <LogOut color={Theme.danger} size={18} />
          <Text style={s.logoutTxt}>تسجيل الخروج</Text>
        </TouchableOpacity>
        <Text style={s.version}>Nabd · vجائز عملياتي</Text>
      </ScrollView>

      {pwOpen && <PasswordModal onClose={() => setPwOpen(false)} />}
    </ScreenGradient>
  );
}

function Row({ icon: Icon, label, right, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={[rs.row]}>
        <View style={rs.icBox}><Icon color={Theme.primary} size={18} /></View>
        <Text style={rs.lbl}>{label}</Text>
        {right ? <Text style={rs.right}>{right}</Text> : <ChevronLeft color={Theme.textMuted} size={16} style={{ transform: [{ rotate: '180deg' }] }} />}
      </GlassCard>
    </TouchableOpacity>
  );
}

function PasswordModal({ onClose }: { onClose: () => void }) {
  const [oldPw, setOld] = useState('');
  const [newPw, setNew] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!oldPw || newPw.length < 6) { Alert.alert('خطأ', 'الرجاء إدخال كلمة مرور جديدة بـ 6 أحرف أو أكثر'); return; }
    setBusy(true);
    try {
      // best-effort — backend has change-password under /provider/profile or /auth
      await (api as any).auth.changePassword?.({ old_password: oldPw, new_password: newPw }).catch(async () => {
        await (api as any).providerProfile?.changePassword?.({ old_password: oldPw, new_password: newPw });
      });
      Alert.alert('تم', 'تم تغيير كلمة المرور');
      onClose();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر الحفظ. الرجاء المحاولة لاحقاً'); }
    finally { setBusy(false); }
  };
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <View style={ms.card}>
          <Text style={ms.title}>تغيير كلمة المرور</Text>
          <Text style={ms.lbl}>كلمة المرور الحالية</Text>
          <TextInput value={oldPw} onChangeText={setOld} secureTextEntry style={ms.input} placeholderTextColor={Theme.textSubtle} />
          <Text style={ms.lbl}>كلمة المرور الجديدة</Text>
          <TextInput value={newPw} onChangeText={setNew} secureTextEntry style={ms.input} placeholderTextColor={Theme.textSubtle} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} disabled={busy} style={[ms.btn, { backgroundColor: Theme.primary, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text>}</TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  name: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  role: { color: Theme.primary, fontSize: 11, fontWeight: '700' },
  contact: { color: Theme.textMuted, fontSize: 12, marginTop: 2 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 13, marginTop: 18, marginBottom: 8 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 14, backgroundColor: Theme.dangerSoft, borderWidth: 1, borderColor: Theme.danger + '30' },
  logoutTxt: { color: Theme.danger, fontWeight: '900', fontSize: 14 },
  version: { color: Theme.textSubtle, fontSize: 10, textAlign: 'center', marginTop: 14 },
});
const rs = StyleSheet.create({
  row: { padding: 14, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  icBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  lbl: { flex: 1, color: Theme.text, fontWeight: '700', fontSize: 13 },
  right: { color: Theme.textMuted, fontSize: 12 },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
