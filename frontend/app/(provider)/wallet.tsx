import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Wallet as WalletIcon, TrendingUp, ArrowDownCircle, ArrowUpCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

export default function ProviderWallet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<any>(null);
  const [recent, setRecent] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([
        providerApi.dashboard.stats(),
        providerApi.dashboard.recent(15).catch(() => ({ items: [] })),
      ]);
      setStats(s); setRecent((r?.items || []).filter((x: any) => x.status === 'completed').slice(0, 10));
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>المحفظة</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        <GlassCard style={s.balanceCard}>
          <WalletIcon color="#fff" size={28} />
          <Text style={s.balLbl}>رصيد اليوم</Text>
          <Text style={s.balNum}>{stats?.today_revenue || 0} <Text style={s.balUnit}>{stats?.currency || 'SAR'}</Text></Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <TrendingUp color="rgba(255,255,255,0.85)" size={14} />
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '700' }}>{stats?.completed_today || 0} طلب مكتمل</Text>
          </View>
        </GlassCard>

        <Text style={s.section}>آخر الإيرادات</Text>
        {recent.length === 0 ? (
          <GlassCard style={{ padding: 22, alignItems: 'center' }}>
            <Text style={{ color: Theme.textMuted }}>لا توجد إيرادات لليوم</Text>
          </GlassCard>
        ) : recent.map((r: any) => (
          <GlassCard key={r.id} style={s.tx}>
            <View style={[s.txIcon, { backgroundColor: Theme.successSoft }]}><ArrowDownCircle color={Theme.success} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.txTitle}>{r.summary_ar || r.type}</Text>
              <Text style={s.txTime}>{new Date(r.createdAt).toLocaleString('ar-SA')}</Text>
            </View>
            <Text style={s.txAmount}>+{r.amount_total || 0} {r.currency || 'SAR'}</Text>
          </GlassCard>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  balanceCard: { padding: 22, backgroundColor: Theme.primary, alignItems: 'center', gap: 4 } as any,
  balLbl: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 6 },
  balNum: { color: '#fff', fontSize: 38, fontWeight: '900', marginTop: 4 },
  balUnit: { fontSize: 16, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  tx: { padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  txIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  txTitle: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  txTime: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  txAmount: { color: Theme.success, fontSize: 14, fontWeight: '900' },
});
