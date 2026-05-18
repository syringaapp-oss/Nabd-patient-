import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, CheckCircle2, XCircle, AlertTriangle, LogOut, RefreshCw, Mail } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { useProvider, statusLabelAr } from '@/src/contexts/ProviderContext';

export default function Pending() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { account, refresh, logout, booting } = useProvider();
  // Auto-refresh every 15s
  useEffect(() => {
    const interval = setInterval(() => refresh(), 15000);
    refresh();
    return () => clearInterval(interval);
  }, [refresh]);

  if (booting) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!account) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><Text style={{ color: Theme.textMuted }}>جلسة منتهية</Text></View></ScreenGradient>;

  const s = account.status;
  const meta = statusLabelAr(s);
  const isApproved = s === 'approved';
  const isRejected = s === 'rejected' || s === 'suspended';
  const needsChanges = s === 'needs_changes';
  const Ic = isApproved ? CheckCircle2 : isRejected ? XCircle : needsChanges ? AlertTriangle : Clock;
  const heroColor = isApproved ? Theme.success : isRejected ? Theme.danger : needsChanges ? Theme.warning : Theme.primary;
  const heroBg = isApproved ? Theme.successSoft : isRejected ? (Theme.dangerSoft || '#FEE2E2') : needsChanges ? Theme.warningSoft : Theme.primarySoft;

  const title = isApproved ? 'مبروك! تم تفعيل حسابك' : isRejected && s === 'rejected' ? 'تم رفض الطلب' : s === 'suspended' ? 'تم إيقاف حسابك' : needsChanges ? 'يتطلب حسابك تعديلات' : 'طلبك تحت المراجعة';
  const desc = isApproved
    ? 'حسابك الآن معتمد ولوحة التحكم ستكون متاحة في المرحلة القادمة (Phase 2).'
    : isRejected && s === 'rejected' ? (account.rejection_reason || 'لم يستوف حسابك المتطلبات. يمكنك التواصل مع فريق الدعم.')
    : s === 'suspended' ? 'تم إيقاف حسابك مؤقتاً. يرجى التواصل مع الإدارة.'
    : needsChanges ? 'فريق المراجعة يطلب بعض التعديلات. ارجع إلى سجل الوثائق لإعادة الرفع.'
    : 'طلبك قيد المراجعة من فريق الإدارة. عادة ما تستغرق المراجعة 24-48 ساعة.';

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={{ width: 40 }} />
        <Text style={styles.topTitle}>حالة الحساب</Text>
        <TouchableOpacity onPress={logout} style={styles.iconBtn}><LogOut color={Theme.danger} size={18} /></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }}>
        <View style={[styles.iconHero, { backgroundColor: heroBg }]}><Ic color={heroColor} size={42} /></View>
        <Text style={styles.h1}>{title}</Text>
        <Text style={styles.sub}>{desc}</Text>
        <View style={[styles.pill, { backgroundColor: heroBg }]}><Text style={[styles.pillTxt, { color: heroColor }]}>{meta.label}</Text></View>

        <GlassCard style={{ padding: 14, marginTop: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Mail color={Theme.textMuted} size={16} />
            <Text style={{ color: Theme.textMuted, fontSize: 12 }}>البريد:</Text>
            <Text style={{ color: Theme.text, fontSize: 13, fontWeight: '800', flex: 1 }}>{account.email}</Text>
          </View>
          <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 10 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: Theme.textMuted, fontSize: 12 }}>نوع الخدمة:</Text>
            <Text style={{ color: Theme.text, fontSize: 13, fontWeight: '800' }}>{account.provider_type}</Text>
          </View>
          {account.approved_at && (<>
            <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 10 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: Theme.textMuted, fontSize: 12 }}>تاريخ الاعتماد:</Text>
              <Text style={{ color: Theme.text, fontSize: 13, fontWeight: '800' }}>{new Date(account.approved_at).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })}</Text>
            </View>
          </>)}
        </GlassCard>

        {needsChanges && (
          <TouchableOpacity onPress={() => router.push('/(provider)/onboarding/kyc' as any)} activeOpacity={0.85} style={{ marginTop: 14 }}>
            <GlassCard style={{ padding: 14, backgroundColor: Theme.warningSoft, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AlertTriangle color={Theme.warning} size={18} />
              <Text style={{ color: Theme.warning, fontWeight: '900', fontSize: 13, flex: 1 }}>اضغط لإعادة رفع المستندات</Text>
            </GlassCard>
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={refresh} style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <RefreshCw color={Theme.primary} size={14} />
          <Text style={{ color: Theme.primary, fontWeight: '700', fontSize: 12 }}>تحديث الحالة</Text>
        </TouchableOpacity>
        <Text style={{ color: Theme.textSubtle, textAlign: 'center', fontSize: 10, marginTop: 6 }}>يتم التحديث تلقائياً كل 15 ثانية</Text>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  iconHero: { width: 96, height: 96, borderRadius: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 16 },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 18, textAlign: 'center' },
  sub: { color: Theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 22, paddingHorizontal: 14 },
  pill: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, marginTop: 14 },
  pillTxt: { fontWeight: '900', fontSize: 12 },
});
