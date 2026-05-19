import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, LogOut, Shield, Banknote, Users, FileCheck2, Moon, Sun, Database, Trash2, RefreshCw } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme, useTheme } from '@/src/theme';
import { useProvider, statusLabelAr } from '@/src/contexts/ProviderContext';
import { providerApi, AVAILABILITY_LABEL_AR } from '@/src/api/provider';

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { account, profile, logout, refresh } = useProvider();
  const { mode, toggleMode } = useTheme();
  const [availability, setAvailability] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { providerApi.availability.get().then(setAvailability).catch(() => {}); }, []);

  const meta = statusLabelAr(account?.status);

  const doLogout = () => {
    Alert.alert('تسجيل الخروج', 'هل أنت متأكد من الخروج من حسابك؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: async () => {
        await logout();
        router.replace('/(provider)/portal/select-type' as any);
      } },
    ]);
  };

  const doSeedReset = () => {
    Alert.alert('حذف البيانات التجريبية', 'سيتم حذف جميع الطلبات التجريبية وإشعاراتها. المتابعة؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await providerApi.seed.reset(); Alert.alert('تم', 'تم حذف البيانات التجريبية'); }
        catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الحذف'); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const doSeedCreate = async () => {
    setBusy(true);
    try {
      const res = await providerApi.seed.create();
      if (res?.seeded === false) Alert.alert('بيانات موجودة', 'لديك بيانات تجريبية بالفعل');
      else Alert.alert('تم', `تم إنشاء ${res?.count || 5} طلب تجريبي`);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الإنشاء'); }
    finally { setBusy(false); }
  };

  const displayName = profile?.display_name_ar || profile?.legal_name || account?.email?.split('@')[0] || 'مقدّم الخدمة';

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 80 }}>
        <Text style={styles.title}>حسابي</Text>

        {/* IDENTITY CARD */}
        <GlassCard style={{ padding: 18, marginTop: 14, alignItems: 'center' }}>
          <View style={styles.avatar}><Text style={styles.avatarTxt}>{displayName.slice(0, 1)}</Text></View>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{account?.email}</Text>
          <View style={styles.badgesRow}>
            <View style={[styles.badge, { backgroundColor: Theme.successSoft }]}><Text style={[styles.badgeTxt, { color: Theme.success }]}>{meta.label}</Text></View>
            <View style={[styles.badge, { backgroundColor: Theme.primarySoft }]}><Text style={[styles.badgeTxt, { color: Theme.primary }]}>{account?.provider_type}</Text></View>
            {availability && (<View style={[styles.badge, { backgroundColor: Theme.bgSoft }]}><Text style={[styles.badgeTxt, { color: Theme.textMuted }]}>{AVAILABILITY_LABEL_AR[availability.status]}</Text></View>)}
          </View>
        </GlassCard>

        {/* INFO ROWS */}
        <Text style={styles.section}>الحساب</Text>
        <Row icon={Shield} label="حالة KYC" value="معتمد" color={Theme.success} />
        <Row icon={Banknote} label="حساب البنك" value="معتمد" color={Theme.success} />
        <Row icon={Users} label="الموظفين" value="إدارة (Phase 2)" color={Theme.textMuted} />
        <Row icon={FileCheck2} label="تاريخ الاعتماد" value={account?.approved_at ? new Date(account.approved_at).toLocaleDateString('ar-SA') : '-'} color={Theme.textMuted} />

        {/* PREFS */}
        <Text style={styles.section}>التفضيلات</Text>
        <TouchableOpacity onPress={toggleMode} activeOpacity={0.85}>
          <GlassCard style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: Theme.bgSoft }]}>{mode === 'dark' ? <Moon color={Theme.text} size={16} /> : <Sun color={Theme.warning} size={16} />}</View>
            <Text style={styles.rowLabel}>المظهر</Text>
            <Text style={[styles.rowValue, { color: Theme.primary }]}>{mode === 'dark' ? 'داكن' : 'فاتح'}</Text>
          </GlassCard>
        </TouchableOpacity>

        {/* DEV / TEST TOOLS */}
        <Text style={styles.section}>أدوات الاختبار</Text>
        <TouchableOpacity onPress={doSeedCreate} disabled={busy} activeOpacity={0.85}>
          <GlassCard style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: Theme.accentSoft }]}><Database color={Theme.accent} size={16} /></View>
            <Text style={styles.rowLabel}>إنشاء بيانات تجريبية</Text>
            {busy ? <ActivityIndicator color={Theme.primary} /> : <ChevronLeft color={Theme.textSubtle} size={16} />}
          </GlassCard>
        </TouchableOpacity>
        <TouchableOpacity onPress={doSeedReset} disabled={busy} activeOpacity={0.85}>
          <GlassCard style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={16} /></View>
            <Text style={[styles.rowLabel, { color: Theme.danger }]}>حذف البيانات التجريبية</Text>
            <ChevronLeft color={Theme.textSubtle} size={16} />
          </GlassCard>
        </TouchableOpacity>
        <TouchableOpacity onPress={refresh} activeOpacity={0.85}>
          <GlassCard style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: Theme.primarySoft }]}><RefreshCw color={Theme.primary} size={16} /></View>
            <Text style={styles.rowLabel}>تحديث بيانات الحساب</Text>
            <ChevronLeft color={Theme.textSubtle} size={16} />
          </GlassCard>
        </TouchableOpacity>

        {/* LOGOUT */}
        <TouchableOpacity onPress={doLogout} activeOpacity={0.85} style={styles.logoutBtn}>
          <LogOut color={Theme.danger} size={16} />
          <Text style={styles.logoutTxt}>تسجيل الخروج</Text>
        </TouchableOpacity>
        <Text style={styles.version}>Nabd Provider · Phase 1B</Text>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ icon: Icon, label, value, color }: any) {
  return (
    <GlassCard style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: Theme.bgSoft }]}><Icon color={color || Theme.text} size={16} /></View>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontSize: 22, fontWeight: '900' },
  avatar: { width: 70, height: 70, borderRadius: 20, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: Theme.primary, fontSize: 28, fontWeight: '900' },
  name: { color: Theme.text, fontSize: 18, fontWeight: '900', marginTop: 12 },
  email: { color: Theme.textMuted, fontSize: 12, marginTop: 4 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeTxt: { fontSize: 10, fontWeight: '900' },
  section: { color: Theme.textMuted, fontSize: 11, fontWeight: '900', marginTop: 20, marginBottom: 6, paddingHorizontal: 4 },
  row: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 } as any,
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: Theme.text, fontSize: 13, fontWeight: '700', flex: 1 },
  rowValue: { fontSize: 12, fontWeight: '800' },
  logoutBtn: { marginTop: 20, padding: 14, borderRadius: 16, backgroundColor: Theme.dangerSoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: Theme.danger + '30' },
  logoutTxt: { color: Theme.danger, fontSize: 13, fontWeight: '900' },
  version: { color: Theme.textSubtle, fontSize: 10, textAlign: 'center', marginTop: 14 },
});
