import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Users, UserCheck, UserX, Truck, Zap, Shuffle, PowerOff, Activity } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { simulatedDriverFor, driverStatusFromAllocStatus, DriverStatusLabelAr, driverColor, plannedRouteSteps, approxDistanceKm } from '@/src/utils/delivery';
import { timeAgo } from './index';

/**
 * Admin Dispatch Control — Phase 3 foundation.
 * Derives driver assignments from allocation events. Buttons are UI-only simulation
 * (no backend changes), prepared for future real driver-API integration.
 */
export default function AdminDispatch() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineDrivers, setOfflineDrivers] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await pharmacyApi.admin.events({ since_minutes: 1440, limit: 1000 });
      setEvents(Array.isArray(r) ? r : []);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  // Aggregate allocation lifecycle from events
  const allocs = useMemo(() => {
    const map = new Map<string, { id: string; pharmacy_account_id?: string; latest: any; events: any[]; status: string; orderId?: string }>();
    for (const e of events) {
      if (e.entity_type !== 'allocation') continue;
      const id = e.entity_id;
      if (!map.has(id)) map.set(id, { id, latest: e, events: [], status: 'unknown', orderId: e.meta?.order_id, pharmacy_account_id: e.pharmacy_account_id });
      const r = map.get(id)!;
      r.events.push(e);
      if (new Date(e.createdAt) > new Date(r.latest.createdAt)) r.latest = e;
      if (e.reason_code) {
        if (/out_for_delivery/.test(e.reason_code)) r.status = 'out_for_delivery';
        else if (/preparing/.test(e.reason_code)) r.status = 'preparing';
        else if (/ready/.test(e.reason_code)) r.status = 'ready_for_pickup';
        else if (/delivered/.test(e.reason_code)) r.status = 'delivered';
        else if (/cancelled|expired|rejected/.test(e.reason_code)) r.status = 'cancelled';
      }
    }
    return Array.from(map.values()).filter(a => a.status !== 'delivered' && a.status !== 'cancelled');
  }, [events]);

  // Driver assignments from simulated pool
  const driverAssignments = useMemo(() => {
    const m: Record<string, { driver: any; allocs: any[] }> = {};
    for (const a of allocs) {
      const d = simulatedDriverFor({ pharmacy_account_id: a.pharmacy_account_id, id: a.id });
      if (offlineDrivers.has(d.id)) continue;
      if (!m[d.id]) m[d.id] = { driver: d, allocs: [] };
      m[d.id].allocs.push(a);
    }
    return m;
  }, [allocs, offlineDrivers]);

  // Driver pool stats
  const stats = useMemo(() => {
    const ids = new Set<string>();
    let busy_n = 0;
    for (const a of allocs) {
      const d = simulatedDriverFor({ pharmacy_account_id: a.pharmacy_account_id, id: a.id });
      ids.add(d.id);
      if (driverStatusFromAllocStatus(a.status) === 'busy') busy_n++;
    }
    const totalPool = 8; // simulated pool size
    const active = ids.size - offlineDrivers.size;
    const offline = offlineDrivers.size;
    const idle = Math.max(0, totalPool - ids.size - offline);
    return { totalPool, active, idle, offline, busy: busy_n, pendingPickup: allocs.filter(a => ['preparing', 'ready_for_pickup'].includes(a.status)).length, inTransit: allocs.filter(a => a.status === 'out_for_delivery').length };
  }, [allocs, offlineDrivers]);

  const forceAssign = async () => {
    setBusy('assign');
    try {
      await new Promise(r => setTimeout(r, 600));
      Alert.alert('تعيين محاكاة', 'تم تعيين السائقين تلقائياً لكل التخصيصات المعلّقة (محاكاة UI). للترقية الحقيقية: ربط بـ Driver Dispatch API.');
    } finally { setBusy(''); }
  };

  const rebalance = async () => {
    setBusy('rebalance');
    try {
      await new Promise(r => setTimeout(r, 600));
      Alert.alert('إعادة التوازن', `تمت إعادة توزيع ${allocs.length} تخصيصاً على المسارات الأقصر (محاكاة UI).`);
    } finally { setBusy(''); }
  };

  const toggleOffline = (driverId: string) => {
    setOfflineDrivers(prev => {
      const n = new Set(prev);
      if (n.has(driverId)) n.delete(driverId); else n.add(driverId);
      return n;
    });
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>غرفة التحكم بالتوصيل</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          {/* Driver pool stats */}
          <Text style={styles.section}>أسطول السائقين (محاكاة)</Text>
          <View style={styles.statGrid}>
            <Metric icon={Users} color={Theme.primary} label="المجموع" value={stats.totalPool} />
            <Metric icon={UserCheck} color={Theme.success} label="نشطون" value={stats.active} />
            <Metric icon={Truck} color={Theme.warning} label="مشغولون" value={stats.busy} />
            <Metric icon={UserX} color={Theme.textSubtle} label="خاملون" value={stats.idle} />
          </View>

          {/* Dispatch queue stats */}
          <Text style={styles.section}>طابور التوزيع</Text>
          <View style={styles.statGrid}>
            <Metric icon={Activity} color={Theme.warning} label="بانتظار الاستلام" value={stats.pendingPickup} />
            <Metric icon={Truck} color={Theme.purple} label="في الطريق" value={stats.inTransit} />
            <Metric icon={PowerOff} color={Theme.danger} label="غير متصل" value={stats.offline} />
            <Metric icon={Users} color={Theme.text} label="مهام نشطة" value={allocs.length} />
          </View>

          {/* Admin actions */}
          <Text style={styles.section}>أدوات التحكم</Text>
          <TouchableOpacity disabled={!!busy} onPress={forceAssign} style={[styles.btn, { backgroundColor: Theme.primary }]}>
            {busy === 'assign' ? <ActivityIndicator color="#fff" /> : <><Zap color="#fff" size={14} /><Text style={styles.btnTxt}>تعيين سائق فوري (محاكاة)</Text></>}
          </TouchableOpacity>
          <TouchableOpacity disabled={!!busy} onPress={rebalance} style={[styles.btn, { backgroundColor: Theme.warning }]}>
            {busy === 'rebalance' ? <ActivityIndicator color="#fff" /> : <><Shuffle color="#fff" size={14} /><Text style={styles.btnTxt}>إعادة توازن التوصيلات</Text></>}
          </TouchableOpacity>

          {/* Active queue */}
          <Text style={styles.section}>التخصيصات النشطة ({allocs.length})</Text>
          {allocs.length === 0 ? (
            <Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 14 }}>لا توجد تخصيصات نشطة حالياً</Text>
          ) : Object.values(driverAssignments).map(({ driver, allocs: list }) => {
            const status = list[0] ? driverStatusFromAllocStatus(list[0].status) : 'available';
            const color = driverColor(status);
            return (
              <GlassCard key={driver.id} style={{ padding: 12, marginTop: 8 } as any}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.driverIcon, { backgroundColor: color + '20' }]}>
                    <Truck color={color} size={16} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.driverName}>{driver.name}</Text>
                    <Text style={styles.driverMeta}>{driver.vehicle} · {driver.id}</Text>
                  </View>
                  <View style={[styles.pill, { backgroundColor: color + '20' }]}>
                    <Text style={[styles.pillTxt, { color }]}>{DriverStatusLabelAr[status]}</Text>
                  </View>
                  <TouchableOpacity onPress={() => toggleOffline(driver.id)} style={[styles.offlineBtn, { backgroundColor: offlineDrivers.has(driver.id) ? Theme.danger : Theme.bgSoft }]}>
                    <PowerOff color={offlineDrivers.has(driver.id) ? '#fff' : Theme.danger} size={12} />
                  </TouchableOpacity>
                </View>
                {/* Sub-list of allocations */}
                {list.map((a: any) => {
                  const route = plannedRouteSteps({ pharmacy_account_id: a.pharmacy_account_id });
                  return (
                    <TouchableOpacity key={a.id} onPress={() => router.push(`/admin/trace/${a.orderId || a.id}?type=order` as any)} style={styles.allocRow}>
                      <View>
                        <Text style={styles.allocId}>طلب #{(a.orderId || '').slice(0, 6)} · تخصيص #{a.id.slice(0, 6)}</Text>
                        <Text style={styles.allocSub}>{a.status} · {timeAgo(a.latest.createdAt)}</Text>
                      </View>
                      <Text style={styles.allocRoute}>{route.length} محطات</Text>
                    </TouchableOpacity>
                  );
                })}
              </GlassCard>
            );
          })}

          {/* Offline drivers list */}
          {offlineDrivers.size > 0 && (
            <>
              <Text style={styles.section}>غير متصل ({offlineDrivers.size})</Text>
              {Array.from(offlineDrivers).map((id) => (
                <View key={id} style={styles.offlineRow}>
                  <PowerOff color={Theme.danger} size={12} />
                  <Text style={{ color: Theme.textMuted, fontSize: 12, flex: 1 }}>{id}</Text>
                  <TouchableOpacity onPress={() => toggleOffline(id)}><Text style={{ color: Theme.primary, fontSize: 11, fontWeight: '900' }}>تشغيل</Text></TouchableOpacity>
                </View>
              ))}
            </>
          )}

          <Text style={styles.note}>
            ملاحظة: طبقة السائقين حالياً محاكاة UI كاملة. هذه الواجهة جاهزة لاستقبال driver-dispatch API الحقيقي مستقبلاً (driver_id, gps_lat, gps_lng, route_polyline).
          </Text>
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

function Metric({ icon: Icon, color, label, value }: any) {
  return (
    <View style={[styles.metric, { borderColor: color + '50' }]}>
      <View style={[styles.mIcon, { backgroundColor: color + '20' }]}><Icon color={color} size={14} /></View>
      <Text style={[styles.mVal, { color }]}>{value}</Text>
      <Text style={styles.mLbl}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 17 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 16, marginBottom: 4 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metric: { width: '23.5%', backgroundColor: Theme.surface, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 4, borderWidth: 1, alignItems: 'center' },
  mIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  mVal: { fontSize: 18, fontWeight: '900', marginTop: 4 },
  mLbl: { color: Theme.text, fontSize: 9, marginTop: 2, textAlign: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12, marginTop: 6 },
  btnTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
  driverIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  driverName: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  driverMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9, fontWeight: '900' },
  offlineBtn: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  allocRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: 6, marginTop: 6, backgroundColor: Theme.bgSoft, borderRadius: 8 },
  allocId: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  allocSub: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  allocRoute: { color: Theme.primary, fontSize: 10, fontWeight: '900' },
  offlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 10, marginTop: 4, backgroundColor: Theme.surface, borderRadius: 10 },
  note: { color: Theme.textSubtle, fontSize: 10, textAlign: 'center', marginTop: 20, lineHeight: 16 },
});
