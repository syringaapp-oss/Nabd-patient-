/**
 * Admin — Financial Overview.
 * Aggregates revenue from system events + recent paid bookings.
 * Real backend: pharmacyApi.admin.events (existing) + adminRefunds.list.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, DollarSign, TrendingUp, RotateCcw, Banknote, CreditCard, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { pharmacyApi } from '@/src/api/pharmacy';
import { isRTL } from '@/src/i18n';

export default function AdminFinance() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [events, setEvents] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ev, ref] = await Promise.all([
        pharmacyApi.admin.events({ since_minutes: 60 * 24 * 30, limit: 5000 }).catch(() => []),
        api.adminRefunds.list().catch(() => []),
      ]);
      setEvents(Array.isArray(ev) ? ev : []);
      setRefunds(Array.isArray(ref) ? ref : []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => {
    const paid = events.filter((e: any) => e.type === 'payment.completed' || e.type === 'order.completed' || e.type === 'booking.completed');
    let totalRevenue = 0;
    let todayRevenue = 0;
    const todayKey = new Date().toISOString().slice(0, 10);
    paid.forEach((e: any) => {
      const amount = e.payload?.amount || e.payload?.total || e.payload?.total_amount || 0;
      totalRevenue += amount;
      const day = (e.createdAt || '').slice(0, 10);
      if (day === todayKey) todayRevenue += amount;
    });
    const refundedAmount = refunds.filter((r: any) => r.status === 'approved').reduce((a: number, r: any) => a + (r.amount || 0), 0);
    const pendingRefunds = refunds.filter((r: any) => r.status === 'requested').length;
    const netRevenue = totalRevenue - refundedAmount;
    return { totalRevenue, todayRevenue, refundedAmount, pendingRefunds, netRevenue, transactionCount: paid.length };
  }, [events, refunds]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={s.title}>التحكم المالي</Text><Text style={s.sub}>آخر 30 يوم</Text></View>
        <DollarSign color={Theme.primary} size={22} />
      </View>
      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
          <GlassCard style={s.heroCard}>
            <TrendingUp color={Theme.success} size={28} />
            <Text style={s.heroLabel}>صافي الإيراد</Text>
            <Text style={s.heroValue}>{stats.netRevenue.toFixed(2)} ر.س</Text>
            <Text style={s.heroSub}>إجمالي {stats.totalRevenue.toFixed(2)} ر.س · مسترد {stats.refundedAmount.toFixed(2)} ر.س</Text>
          </GlassCard>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <GlassCard style={s.kpi}><Banknote color={Theme.success} size={20} /><Text style={s.kpiVal}>{stats.todayRevenue.toFixed(0)}</Text><Text style={s.kpiLbl}>إيراد اليوم (ر.س)</Text></GlassCard>
            <GlassCard style={s.kpi}><CreditCard color={Theme.primary} size={20} /><Text style={s.kpiVal}>{stats.transactionCount}</Text><Text style={s.kpiLbl}>عدد المعاملات</Text></GlassCard>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TouchableOpacity onPress={() => router.push('/admin/refunds' as any)} style={{ flex: 1 }}>
              <GlassCard style={s.kpi}><RotateCcw color={Theme.warning} size={20} /><Text style={s.kpiVal}>{stats.pendingRefunds}</Text><Text style={s.kpiLbl}>استردادات معلقة</Text></GlassCard>
            </TouchableOpacity>
            <GlassCard style={s.kpi}><AlertTriangle color={Theme.danger} size={20} /><Text style={s.kpiVal}>{stats.refundedAmount.toFixed(0)}</Text><Text style={s.kpiLbl}>مبلغ مسترد إجمالي</Text></GlassCard>
          </View>

          <Text style={s.section}>آخر 10 معاملات</Text>
          {events.filter((e: any) => e.type === 'payment.completed' || e.type === 'order.completed').slice(0, 10).map((e: any, i: number) => (
            <GlassCard key={e.id || i} style={s.txnRow}>
              <View style={[s.txnIc, { backgroundColor: Theme.successSoft }]}><Banknote color={Theme.success} size={14} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.txnTitle} numberOfLines={1}>{e.type}</Text>
                <Text style={s.txnMeta}>{new Date(e.createdAt).toLocaleString('ar-SA')}</Text>
              </View>
              <Text style={s.txnAmount}>{(e.payload?.amount || e.payload?.total || e.payload?.total_amount || 0).toFixed(2)} ر.س</Text>
            </GlassCard>
          ))}
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 17 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  heroCard: { padding: 20, alignItems: 'center', gap: 6, borderLeftWidth: 4, borderLeftColor: Theme.success } as any,
  heroLabel: { color: Theme.textMuted, fontSize: 12, marginTop: 4 },
  heroValue: { color: Theme.text, fontWeight: '900', fontSize: 28, marginTop: 4 },
  heroSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4, textAlign: 'center' },
  kpi: { flex: 1, padding: 12, alignItems: 'center', gap: 4 } as any,
  kpiVal: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  kpiLbl: { color: Theme.textMuted, fontSize: 10, textAlign: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 20, marginBottom: 8 },
  txnRow: { padding: 10, marginBottom: 6, flexDirection: 'row', gap: 8, alignItems: 'center' } as any,
  txnIc: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txnTitle: { color: Theme.text, fontWeight: '900', fontSize: 11 },
  txnMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  txnAmount: { color: Theme.success, fontWeight: '900', fontSize: 13 },
});
