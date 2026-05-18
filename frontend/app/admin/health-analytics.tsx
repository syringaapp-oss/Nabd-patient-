import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Pill, Heart, Activity, AlertTriangle, FlaskConical, Home, ShieldCheck, TrendingUp } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';

/**
 * Admin Health Analytics — derives metrics from system_events stream.
 * No new backend endpoints required.
 */
export default function AdminHealthAnalytics() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await pharmacyApi.admin.events({ since_minutes: 10080, limit: 2000 }); // 7 days
      setEvents(Array.isArray(r) ? r : []);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const stats = useMemo(() => {
    const labBookings = events.filter(e => e.entity_type === 'lab_booking');
    const radBookings = events.filter(e => e.entity_type === 'radiology_booking');
    const insurancePending = events.filter(e => e.type === 'insurance.pending').length;
    const insuranceApproved = events.filter(e => e.type === 'insurance.approved').length;
    const insuranceRejected = events.filter(e => e.type === 'insurance.rejected').length;
    const homeVisits = events.filter(e => e.type === 'home_visit.assigned').length;
    const bookingsCreated = events.filter(e => e.type === 'booking.created').length;
    const bookingsCompleted = events.filter(e => e.type === 'booking.completed').length;
    const bookingsCancelled = events.filter(e => e.type === 'booking.cancelled' && (e.entity_type === 'lab_booking' || e.entity_type === 'radiology_booking')).length;
    // Provider slot utilization (proxy)
    const uniqueProviders = new Set<string>();
    for (const e of labBookings.concat(radBookings)) if (e.pharmacy_account_id) uniqueProviders.add(e.pharmacy_account_id);
    const labBookingsCount = new Set(labBookings.map(e => e.entity_id)).size;
    const radBookingsCount = new Set(radBookings.map(e => e.entity_id)).size;
    return { insurancePending, insuranceApproved, insuranceRejected, homeVisits, bookingsCreated, bookingsCompleted, bookingsCancelled, uniqueProviders: uniqueProviders.size, labBookingsCount, radBookingsCount };
  }, [events]);

  const insuranceRate = stats.insurancePending + stats.insuranceApproved + stats.insuranceRejected;
  const approvalPct = insuranceRate > 0 ? Math.round((stats.insuranceApproved / insuranceRate) * 100) : 0;
  const completionPct = stats.bookingsCreated > 0 ? Math.round((stats.bookingsCompleted / stats.bookingsCreated) * 100) : 0;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تحليلات الصحة (7 أيام)</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          {/* KPI ring */}
          <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 } as any}>
            <View style={styles.ring}>
              <Text style={styles.ringPct}>{completionPct}%</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.h2}>معدّل إنجاز الحجوزات</Text>
              <Text style={styles.h3}>{stats.bookingsCompleted} من {stats.bookingsCreated} حجز</Text>
              <Text style={styles.h3}>ملغية: {stats.bookingsCancelled}</Text>
            </View>
          </GlassCard>

          <Text style={styles.section}>التأمين</Text>
          <View style={styles.statGrid}>
            <Metric icon={ShieldCheck} color={Theme.warning} label="معلّق" value={stats.insurancePending} />
            <Metric icon={ShieldCheck} color={Theme.success} label="مقبول" value={stats.insuranceApproved} />
            <Metric icon={ShieldCheck} color={Theme.danger} label="مرفوض" value={stats.insuranceRejected} />
            <Metric icon={TrendingUp} color={Theme.primary} label="معدّل القبول" value={`${approvalPct}%`} />
          </View>

          <Text style={styles.section}>التحاليل والأشعة</Text>
          <View style={styles.statGrid}>
            <Metric icon={FlaskConical} color={Theme.primary} label="حجوزات تحاليل" value={stats.labBookingsCount} />
            <Metric icon={FlaskConical} color={Theme.purple} label="حجوزات أشعة" value={stats.radBookingsCount} />
            <Metric icon={Home} color={Theme.warning} label="زيارات منزلية" value={stats.homeVisits} />
            <Metric icon={Activity} color={Theme.text} label="مقدمو خدمة نشطون" value={stats.uniqueProviders} />
          </View>

          <Text style={styles.section}>الأدوية والتذكيرات</Text>
          <View style={styles.statRow}>
            <Pill color={Theme.warning} size={16} />
            <Text style={styles.note}>تحليلات الالتزام بالأدوية المزمنة + تنبيهات الجرعات الفائتة تتطلب endpoint إضافياً لاحقاً. حالياً تُعرض من تطبيق المريض فقط في /health/medications.</Text>
          </View>

          <Text style={styles.section}>قابلية الاستخدام (Provider Slots)</Text>
          <View style={styles.statRow}>
            <Activity color={Theme.primary} size={16} />
            <Text style={styles.note}>عدد التخصيصات المفتوحة لكل مقدم خدمة يظهر في /admin/clinical. لتفعيل metrics slot-by-slot يلزم endpoint جديد.</Text>
          </View>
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
  ring: { width: 76, height: 76, borderRadius: 38, borderWidth: 6, borderColor: Theme.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.primarySoft },
  ringPct: { color: Theme.primary, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  h3: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 6 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metric: { width: '23.5%', backgroundColor: Theme.surface, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 4, borderWidth: 1, alignItems: 'center' },
  mIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  mVal: { fontSize: 18, fontWeight: '900', marginTop: 4 },
  mLbl: { color: Theme.text, fontSize: 9, marginTop: 2, textAlign: 'center' },
  statRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, backgroundColor: Theme.surface, borderRadius: 10 },
  note: { color: Theme.textMuted, fontSize: 11, flex: 1, lineHeight: 16 },
});
