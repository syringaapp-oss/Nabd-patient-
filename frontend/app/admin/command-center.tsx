import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

const STATE_COLORS: Record<string, string> = {
  REQUESTED: '#6b7280', MATCHING: '#f59e0b', ASSIGNED: '#3b82f6',
  CONFIRMED: '#10b981', IN_PROGRESS: '#0ea5e9', COMPLETED: '#16a34a', CANCELLED: '#ef4444',
};
const KIND_LABELS: Record<string, string> = {
  pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', nursing: 'رعاية', consultation: 'استشارة',
};

/** Admin Command Center — single aggregated control panel. */
export default function CommandCenter() {
  const router = useRouter();
  const [snap, setSnap] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const d = await api.adminCommandCenter.snapshot(); setSnap(d); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const iv = setInterval(load, 20000); return () => clearInterval(iv); }, [load]);

  const retryBroadcast = async (kind: string, id: string) => {
    try { await api.bookingFlow.retry(kind, id); Alert.alert('تم', 'تمت إعادة البحث عن مزوّد'); load(); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };
  const forceCancel = (kind: string, id: string) => {
    Alert.alert('تأكيد', 'هل أنت متأكد من إلغاء هذا الحجز قسراً؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم، إلغاء', style: 'destructive', onPress: async () => {
        try { await api.bookingFlow.resolve(kind, id, { resolution: 'force_cancel', reason: 'admin_force_cancel' }); load(); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };
  const markRefund = (kind: string, id: string) => {
    Alert.alert('استرداد', 'تأكيد استرداد المبلغ؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم', onPress: async () => {
        try { await api.bookingOps.markPayment(kind, id, { status: 'refunded' }); Alert.alert('تم', 'تم تسجيل الاسترداد'); load(); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };

  if (loading) return <SafeAreaView style={s.center}><ActivityIndicator size="large" /></SafeAreaView>;
  if (!snap) return <SafeAreaView style={s.center}><Text>—</Text></SafeAreaView>;

  const sum = snap.summary || {};
  const StatRow = ({ label, n }: { label: string; n: any }) => (
    <View style={s.stat}><Text style={s.statLabel}>{label}</Text><Text style={s.statValue}>{n?.active ?? n ?? 0}<Text style={s.statTotal}> / {n?.total ?? '—'}</Text></Text></View>
  );

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'مركز التحكم' }} />
      <ScrollView contentContainerStyle={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <View style={s.card}>
          <Text style={s.cardTitle}>الحالة العامة (نشط / إجمالي)</Text>
          <View style={s.row}>
            <StatRow label="صيدلية" n={sum.orders} />
            <StatRow label="تحاليل" n={sum.labs} />
            <StatRow label="أشعة" n={sum.radiology} />
            <StatRow label="رعاية" n={sum.nursing} />
            <StatRow label="استشارة" n={sum.consultation} />
          </View>
          <View style={s.row}>
            <StatRow label="مزوّدون" n={sum.providers} />
            <StatRow label="مرضى" n={sum.patients?.total} />
            <StatRow label="أحداث ٢٤س" n={sum.events_last_24h} />
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>عالقون في البحث (&gt;15د)</Text>
          {(snap.stuck_matching?.pharmacy || []).map((o: any) => (
            <View key={o.id} style={s.stuckRow}>
              <TouchableOpacity onPress={() => router.push(`/tracking/pharmacy/${o.id}` as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Text style={s.stuckTag}>صيدلية</Text>
                <Text style={s.stuckId}>#{o.tracking_id || o.id}</Text>
                <Text style={s.muted}>{new Date(o.createdAt).toLocaleString('ar')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => retryBroadcast('pharmacy', o.id)} style={s.miniBtn}><Text style={s.miniBtnText}>إعادة بث</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => forceCancel('pharmacy', o.id)} style={[s.miniBtn, s.miniBtnDanger]}><Text style={s.miniBtnText}>إلغاء</Text></TouchableOpacity>
            </View>
          ))}
          {(snap.stuck_matching?.nursing || []).map((o: any) => (
            <View key={o.id} style={s.stuckRow}>
              <TouchableOpacity onPress={() => router.push(`/tracking/nursing/${o.id}` as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Text style={s.stuckTag}>رعاية</Text>
                <Text style={s.stuckId}>#{o.tracking_id || o.id}</Text>
                <Text style={s.muted}>{new Date(o.createdAt).toLocaleString('ar')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => retryBroadcast('nursing', o.id)} style={s.miniBtn}><Text style={s.miniBtnText}>إعادة بث</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => forceCancel('nursing', o.id)} style={[s.miniBtn, s.miniBtnDanger]}><Text style={s.miniBtnText}>إلغاء</Text></TouchableOpacity>
            </View>
          ))}
          {((snap.stuck_matching?.pharmacy || []).length + (snap.stuck_matching?.nursing || []).length) === 0 && <Text style={s.muted}>لا يوجد.</Text>}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>الحجوزات الحيّة ({snap.live_bookings?.length || 0})</Text>
          {(snap.live_bookings || []).slice(0, 30).map((b: any) => (
            <View key={`${b.kind}-${b.id}`} style={s.liveRow}>
              <TouchableOpacity onPress={() => router.push(`/tracking/${b.kind}/${b.id}` as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Text style={s.liveKind}>{KIND_LABELS[b.kind] || b.kind}</Text>
                <Text style={s.liveId}>#{(b.tracking_id || b.id).slice(0, 10)}</Text>
                <View style={[s.pill, { backgroundColor: STATE_COLORS[b.universal_state] || '#6b7280' }]}>
                  <Text style={s.pillText}>{b.universal_state}</Text>
                </View>
              </TouchableOpacity>
              {(['MATCHING', 'ASSIGNED'].includes(b.universal_state)) && (
                <TouchableOpacity onPress={() => retryBroadcast(b.kind, b.id)} style={s.miniBtn}><Text style={s.miniBtnText}>إعادة</Text></TouchableOpacity>
              )}
              {!['COMPLETED', 'CANCELLED'].includes(b.universal_state) && (
                <TouchableOpacity onPress={() => forceCancel(b.kind, b.id)} style={[s.miniBtn, s.miniBtnDanger]}><Text style={s.miniBtnText}>إلغاء</Text></TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => markRefund(b.kind, b.id)} style={[s.miniBtn, s.miniBtnWarn]}><Text style={s.miniBtnText}>استرداد</Text></TouchableOpacity>
            </View>
          ))}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>المعاملات الفاشلة (آخر 7 أيام)</Text>
          {(snap.failed_transactions || []).slice(0, 20).map((e: any, i: number) => (
            <View key={i} style={s.failRow}>
              <Text style={s.failEntity}>{e.entity_type} · {e.entity_id?.slice(0, 8)}</Text>
              <Text style={s.muted}>{new Date(e.createdAt).toLocaleString('ar')}</Text>
              {!!e.meta?.error && <Text style={s.failReason}>{e.meta.error}</Text>}
            </View>
          ))}
          {(snap.failed_transactions || []).length === 0 && <Text style={s.muted}>لا فشل مسجّل.</Text>}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>أعلى المزوّدين أداءً</Text>
          {(snap.top_providers || []).slice(0, 10).map((p: any) => (
            <View key={p.provider_id || p.user_id} style={s.provRow}>
              <Text style={s.provName}>{p.name_ar || p.user_id?.slice(0, 8)}</Text>
              <Text style={s.muted}>{p.type} · {p.total_60d} طلب</Text>
              <Text style={s.score}>{p.score}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 12 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '30%', backgroundColor: '#f3f4f6', padding: 10, borderRadius: 10 },
  statLabel: { fontSize: 11, color: '#6b7280' },
  statValue: { fontSize: 18, fontWeight: '700', color: '#111827' },
  statTotal: { fontSize: 12, color: '#9ca3af', fontWeight: '400' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  liveKind: { fontSize: 12, color: '#6b7280', width: 70 },
  liveId: { flex: 1, fontSize: 12, color: '#111827' },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  stuckRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  stuckTag: { fontSize: 11, color: '#b45309', backgroundColor: '#fef3c7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  stuckId: { flex: 1, fontSize: 12, color: '#111827' },
  failRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  failEntity: { fontSize: 12, fontWeight: '600', color: '#111827' },
  failReason: { fontSize: 11, color: '#b91c1c' },
  provRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  provName: { fontSize: 13, fontWeight: '600', color: '#111827', flex: 1 },
  score: { fontSize: 16, fontWeight: '700', color: '#10b981' },
  muted: { fontSize: 11, color: '#6b7280' },
  miniBtn: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#0ea5e9' },
  miniBtnDanger: { backgroundColor: '#ef4444' },
  miniBtnWarn: { backgroundColor: '#f59e0b' },
  miniBtnText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
