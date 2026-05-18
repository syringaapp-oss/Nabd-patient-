import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Heart, AlertTriangle, RefreshCw, Activity, Wrench } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { timeAgo } from './index';

export default function AdminHealth() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string>('');
  const [lastSweep, setLastSweep] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const r = await pharmacyApi.admin.events({ since_minutes: 1440, limit: 1000 });
      setEvents(Array.isArray(r) ? r : []);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const stats = useMemo(() => {
    const byOrder: Record<string, any[]> = {};
    for (const e of events) {
      const oid = e.entity_type === 'order' ? e.entity_id : e.meta?.order_id;
      if (!oid) continue;
      (byOrder[oid] = byOrder[oid] || []).push(e);
    }
    const cutoff = Date.now() - 15 * 60_000;
    const delayedCutoff = Date.now() - 30 * 60_000;
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    let stuckBroadcasts = 0, uncompletedAllocs = 0, failedOrders = 0, retryable = 0;
    let activeDeliveries = 0, delayedDeliveries = 0, deliveredToday = 0;
    for (const [, arr] of Object.entries(byOrder)) {
      arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const latest = arr[0];
      if (latest.type === 'broadcast.sent' && new Date(latest.createdAt).getTime() < cutoff) { stuckBroadcasts++; retryable++; }
      if (latest.type === 'allocation.updated' && !['order.completed', 'order.cancelled'].includes(latest.type)) uncompletedAllocs++;
      if (latest.reason_code === 'no_pharmacy_available' || latest.type === 'broadcast.fallback_split') failedOrders++;
      // Delivery tracking
      const allocEvents = arr.filter(e => e.entity_type === 'allocation' || e.type === 'order.completed');
      const latestAlloc = allocEvents[0];
      if (latestAlloc) {
        if (latestAlloc.type === 'order.completed' && new Date(latestAlloc.createdAt) >= startOfDay) deliveredToday++;
        else if (['allocation.created', 'allocation.updated'].includes(latestAlloc.type) && !/cancelled|rejected|expired/.test(latestAlloc.reason_code || '')) {
          activeDeliveries++;
          if (new Date(latestAlloc.createdAt).getTime() < delayedCutoff) delayedDeliveries++;
        }
      }
    }
    return { stuckBroadcasts, uncompletedAllocs, failedOrders, retryable, totalEvents: events.length, activeDeliveries, delayedDeliveries, deliveredToday };
  }, [events]);

  const runSweep = async () => {
    setBusy('sweep');
    try {
      const r = await pharmacyApi.admin.expireStaleBroadcasts(10);
      setLastSweep(r);
      await load();
      Alert.alert('تم', `تم فحص ${r.scanned} بث · ترقية: ${r.advanced} · توزيع: ${r.fallbacked}`);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'fail'); }
    finally { setBusy(''); }
  };

  const runAllocSweep = async () => {
    setBusy('alloc');
    try {
      const r = await pharmacyApi.admin.expireStaleAllocations();
      await load();
      Alert.alert('تم', `تم ترقية/إلغاء ${r?.expired || 0} تخصيص`);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'fail'); }
    finally { setBusy(''); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>صحة النظام</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Heart color={stats.stuckBroadcasts + stats.failedOrders > 0 ? Theme.danger : Theme.success} size={20} />
              <Text style={styles.h2}>الحالة العامة</Text>
            </View>
            <Text style={[styles.statusBig, { color: stats.stuckBroadcasts + stats.failedOrders > 0 ? Theme.warning : Theme.success }]}>
              {stats.stuckBroadcasts + stats.failedOrders > 0 ? 'يوجد عالقون يحتاجون تدخلاً' : 'سليم بالكامل'}
            </Text>
          </GlassCard>

          <View style={styles.statGrid}>
            <Metric icon={AlertTriangle} color={Theme.danger} label="بثوث عالقة" value={stats.stuckBroadcasts} />
            <Metric icon={Activity} color={Theme.warning} label="تخصيصات مفتوحة" value={stats.uncompletedAllocs} />
            <Metric icon={Wrench} color={Theme.primary} label="قابل للإعادة" value={stats.retryable} />
            <Metric icon={Activity} color={Theme.text} label="أحداث 24س" value={stats.totalEvents} />
          </View>

          <Text style={styles.section}>طبقة التوصيل</Text>
          <View style={styles.statGrid}>
            <Metric icon={Activity} color={Theme.purple} label="توصيلات نشطة" value={stats.activeDeliveries} />
            <Metric icon={AlertTriangle} color={Theme.warning} label="متأخرة (>30د)" value={stats.delayedDeliveries} />
            <Metric icon={Activity} color={Theme.success} label="وصلت اليوم" value={stats.deliveredToday} />
            <Metric icon={Wrench} color={Theme.text} label="معدّل الإنجاز" value={stats.activeDeliveries + stats.deliveredToday > 0 ? `${Math.round((stats.deliveredToday / (stats.activeDeliveries + stats.deliveredToday)) * 100)}%` : '—'} />
          </View>

          <Text style={styles.section}>أدوات الإصلاح</Text>

          <TouchableOpacity disabled={!!busy} onPress={runSweep} style={[styles.bigBtn, { backgroundColor: Theme.warning }]}>
            {busy === 'sweep' ? <ActivityIndicator color="#fff" /> : <><RefreshCw color="#fff" size={16} /><Text style={styles.bigTxt}>تشغيل إلغاء البثوث العالقة (10د)</Text></>}
          </TouchableOpacity>

          <TouchableOpacity disabled={!!busy} onPress={runAllocSweep} style={[styles.bigBtn, { backgroundColor: Theme.primary }]}>
            {busy === 'alloc' ? <ActivityIndicator color="#fff" /> : <><RefreshCw color="#fff" size={16} /><Text style={styles.bigTxt}>تشغيل إلغاء التخصيصات المنتهية</Text></>}
          </TouchableOpacity>

          {lastSweep && (
            <GlassCard style={{ padding: 10, marginTop: 12 } as any}>
              <Text style={styles.lastSweep}>آخر فحص: فحص {lastSweep.scanned} · ترقية {lastSweep.advanced} · توزيع {lastSweep.fallbacked}</Text>
            </GlassCard>
          )}
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

function Metric({ icon: Icon, color, label, value }: any) {
  return (
    <View style={[styles.metric, { borderColor: color + '50' }]}>
      <View style={[styles.mIcon, { backgroundColor: color + '20' }]}><Icon color={color} size={16} /></View>
      <Text style={[styles.mVal, { color }]}>{value}</Text>
      <Text style={styles.mLbl}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  statusBig: { fontSize: 14, fontWeight: '900', marginTop: 6 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  metric: { width: '47%', backgroundColor: Theme.surface, borderRadius: 12, padding: 12, borderWidth: 1, alignItems: 'center' },
  mIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mVal: { fontSize: 22, fontWeight: '900', marginTop: 6 },
  mLbl: { color: Theme.text, fontSize: 11, marginTop: 4 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 20, marginBottom: 4 },
  bigBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12, marginTop: 8 },
  bigTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  lastSweep: { color: Theme.text, fontSize: 11, textAlign: 'center' },
});
