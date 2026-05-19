import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, ChevronLeft, ChevronRight, TrendingUp, Clock, CheckCircle2, Play, Database, Power, RefreshCw } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { useProvider } from '@/src/contexts/ProviderContext';
import { providerApi, AVAILABILITY_LABEL_AR, REQUEST_TYPE_LABEL_AR, REQUEST_STATUS_LABEL_AR } from '@/src/api/provider';
import { typeIcon, typeColor, statusColor, statusSoftBg, timeAgoAr } from '@/src/utils/providerHelpers';

type Stats = { today_requests: number; pending_requests: number; completed_today: number; in_progress: number; accepted_total: number; today_revenue: number; currency: string };
type Availability = { status: 'online' | 'offline' | 'busy' | 'accepting_orders'; last_online_at?: string; last_offline_at?: string };

export default function ProviderDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { account, profile, refresh } = useProvider();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<any[]>([]);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [unread, setUnread] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, r, a, n] = await Promise.all([
        providerApi.dashboard.stats(),
        providerApi.dashboard.recent(3),
        providerApi.availability.get(),
        providerApi.notifications.list({ limit: 1 }),
      ]);
      setStats(s);
      setRecent(r?.items || []);
      setAvailability(a);
      setUnread(n?.unread_count || 0);
    } catch (e: any) {
      console.warn('dashboard load failed', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);

  const toggleAvailability = async () => {
    if (!availability || busy) return;
    setBusy(true);
    try {
      const next = availability.status === 'accepting_orders' || availability.status === 'online' ? 'offline' : 'accepting_orders';
      const res = await providerApi.availability.set({ status: next });
      setAvailability(res);
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر تحديث الحالة');
    } finally {
      setBusy(false);
    }
  };

  const runSeed = async () => {
    try {
      setBusy(true);
      const res = await providerApi.seed.create();
      if (res?.seeded === false) {
        Alert.alert('بيانات تجريبية', 'البيانات التجريبية موجودة مسبقاً');
      } else {
        Alert.alert('تم الإنشاء', `تم إنشاء ${res?.count || 5} طلب تجريبي`);
      }
      await load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'فشل الإنشاء');
    } finally {
      setBusy(false);
    }
  };

  const isOnline = availability?.status === 'online' || availability?.status === 'accepting_orders';
  const availColor = isOnline ? Theme.success : availability?.status === 'busy' ? Theme.warning : Theme.textMuted;
  const availBg = isOnline ? Theme.successSoft : availability?.status === 'busy' ? Theme.warningSoft : Theme.bgSoft;

  if (loading) {
    return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  }

  const displayName = profile?.display_name_ar || profile?.legal_name || account?.email?.split('@')[0] || 'مقدّم الخدمة';

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>أهلاً ·</Text>
            <Text style={styles.name} numberOfLines={1}>{displayName}</Text>
            <Text style={styles.type}>{account?.provider_type ? `نوع الخدمة: ${account.provider_type}` : ''}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/(provider)/(tabs)/notifications' as any)} style={styles.bellBtn}>
            <Bell color={Theme.text} size={20} />
            {unread > 0 && (
              <View style={styles.badge}><Text style={styles.badgeTxt}>{unread > 9 ? '9+' : unread}</Text></View>
            )}
          </TouchableOpacity>
        </View>

        {/* AVAILABILITY STATUS CARD */}
        <GlassCard style={{ padding: 16, marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={[styles.dot, { backgroundColor: availColor }]} />
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.cardTitle}>حالتي</Text>
              <Text style={[styles.cardSub, { color: availColor, fontWeight: '900' }]}>{AVAILABILITY_LABEL_AR[availability?.status || 'offline']}</Text>
            </View>
            <TouchableOpacity onPress={toggleAvailability} disabled={busy} activeOpacity={0.85} style={[styles.toggleBtn, { backgroundColor: availBg, borderColor: availColor + '40' }]}>
              {busy ? <ActivityIndicator color={availColor} /> : (<>
                <Power color={availColor} size={14} />
                <Text style={[styles.toggleTxt, { color: availColor }]}>{isOnline ? 'إخفاء' : 'ابدأ العمل'}</Text>
              </>)}
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* STATS GRID */}
        <View style={styles.statsGrid}>
          <StatCard icon={Clock} label="بانتظار" value={stats?.pending_requests || 0} color={Theme.warning} bg={Theme.warningSoft} />
          <StatCard icon={Play} label="قيد التنفيذ" value={stats?.in_progress || 0} color={Theme.purple} bg={'rgba(139,92,246,0.12)'} />
          <StatCard icon={CheckCircle2} label="مكتمل اليوم" value={stats?.completed_today || 0} color={Theme.success} bg={Theme.successSoft} />
          <StatCard icon={TrendingUp} label={`إيراد اليوم (${stats?.currency || 'SAR'})`} value={stats?.today_revenue || 0} color={Theme.primary} bg={Theme.primarySoft} />
        </View>

        {/* RECENT REQUESTS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.h2}>أحدث الطلبات</Text>
          <TouchableOpacity onPress={() => router.push('/(provider)/(tabs)/requests' as any)} style={styles.linkRow}>
            <Text style={styles.link}>عرض الكل</Text>
            <ChevronLeft color={Theme.primary} size={14} />
          </TouchableOpacity>
        </View>

        {recent.length === 0 ? (
          <GlassCard style={{ padding: 24, alignItems: 'center' }}>
            <Database color={Theme.textSubtle} size={28} />
            <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد طلبات حالياً</Text>
            <TouchableOpacity onPress={runSeed} disabled={busy} activeOpacity={0.85} style={[styles.seedBtn]}>
              {busy ? <ActivityIndicator color={'#fff'} /> : <Text style={styles.seedTxt}>إنشاء بيانات تجريبية</Text>}
            </TouchableOpacity>
          </GlassCard>
        ) : (
          recent.map((r) => <RecentCard key={r.id} req={r} onPress={() => router.push(`/(provider)/requests/${r.id}` as any)} />)
        )}

        {/* QUICK ACTIONS */}
        <View style={styles.quickRow}>
          <TouchableOpacity onPress={() => router.push('/(provider)/(tabs)/schedule' as any)} activeOpacity={0.85} style={styles.quickAction}>
            <Text style={styles.quickIcon}>📅</Text>
            <Text style={styles.quickLabel}>الجدول</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(provider)/chat' as any)} activeOpacity={0.85} style={styles.quickAction}>
            <Text style={styles.quickIcon}>💬</Text>
            <Text style={styles.quickLabel}>المحادثات</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(provider)/analytics' as any)} activeOpacity={0.85} style={styles.quickAction}>
            <Text style={styles.quickIcon}>📊</Text>
            <Text style={styles.quickLabel}>التحليلات</Text>
          </TouchableOpacity>
        </View>
        {account?.provider_type === 'pharmacy' && (
          <View style={styles.quickRow}>
            <TouchableOpacity onPress={() => router.push('/(provider)/pharmacy/orders' as any)} activeOpacity={0.85} style={styles.quickAction}>
              <Text style={styles.quickIcon}>📋</Text>
              <Text style={styles.quickLabel}>الطلبات</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(provider)/inventory' as any)} activeOpacity={0.85} style={styles.quickAction}>
              <Text style={styles.quickIcon}>📦</Text>
              <Text style={styles.quickLabel}>المخزون</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(provider)/wallet' as any)} activeOpacity={0.85} style={styles.quickAction}>
              <Text style={styles.quickIcon}>💰</Text>
              <Text style={styles.quickLabel}>المحفظة</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(provider)/settings' as any)} activeOpacity={0.85} style={styles.quickAction}>
              <Text style={styles.quickIcon}>⚙️</Text>
              <Text style={styles.quickLabel}>الإعدادات</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </ScreenGradient>
  );
}

function StatCard({ icon: Icon, label, value, color, bg }: any) {
  return (
    <GlassCard style={[styles.statCard, { backgroundColor: Theme.surface }]}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}><Icon color={color} size={18} /></View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </GlassCard>
  );
}

function RecentCard({ req, onPress }: { req: any; onPress: () => void }) {
  const TypeIcon = typeIcon(req.type);
  const tColor = typeColor(req.type);
  const sColor = statusColor(req.status);
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[styles.typeIconWrap, { backgroundColor: tColor + '20' }]}><TypeIcon color={tColor} size={20} /></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.recTitle} numberOfLines={1}>{req.patient?.name || '-'}</Text>
            <View style={[styles.statusPill, { backgroundColor: statusSoftBg(req.status), borderColor: sColor + '40' }]}>
              <Text style={[styles.statusPillTxt, { color: sColor }]}>{REQUEST_STATUS_LABEL_AR[req.status]}</Text>
            </View>
          </View>
          <Text style={styles.recSummary} numberOfLines={1}>{req.summary_ar || REQUEST_TYPE_LABEL_AR[req.type]}</Text>
          <Text style={styles.recMeta}>{timeAgoAr(req.createdAt)} · {req.amount_total || 0} {req.currency || 'SAR'}</Text>
        </View>
        <ChevronLeft color={Theme.textSubtle} size={18} />
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greet: { color: Theme.textMuted, fontSize: 12 },
  name: { color: Theme.text, fontSize: 22, fontWeight: '900', marginTop: 2 },
  type: { color: Theme.textSubtle, fontSize: 11, marginTop: 4 },
  bellBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft, position: 'relative' },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: Theme.danger, borderRadius: 999, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeTxt: { color: '#fff', fontSize: 10, fontWeight: '900' },
  dot: { width: 14, height: 14, borderRadius: 999 },
  cardTitle: { color: Theme.textMuted, fontSize: 11 },
  cardSub: { fontSize: 14, marginTop: 2 },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  toggleTxt: { fontSize: 12, fontWeight: '900' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -4 },
  statCard: { width: '50%', padding: 14 } as any,
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { color: Theme.text, fontSize: 22, fontWeight: '900', marginTop: 10 },
  statLabel: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22 },
  h2: { color: Theme.text, fontSize: 16, fontWeight: '900' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  link: { color: Theme.primary, fontSize: 12, fontWeight: '700' },
  typeIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  recTitle: { color: Theme.text, fontSize: 13, fontWeight: '800', flex: 1 },
  recSummary: { color: Theme.textMuted, fontSize: 12, marginTop: 4 },
  recMeta: { color: Theme.textSubtle, fontSize: 10, marginTop: 4 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  statusPillTxt: { fontSize: 10, fontWeight: '900' },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  quickAction: { flex: 1, backgroundColor: Theme.surface, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center', gap: 6 },
  quickIcon: { fontSize: 20 },
  quickLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  seedBtn: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: Theme.primary },
  seedTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
});
  // suppress unused
  // eslint-disable-next-line
  const _u = ChevronRight;
