import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';
import { InvoiceCard } from '@/src/components/InvoiceCard';
import { DocsUploader } from '@/src/components/DocsUploader';
import { useRealtimeBooking } from '@/src/utils/realtime';

const STATE_COLORS: Record<string, string> = {
  REQUESTED: '#6b7280', MATCHING: '#f59e0b', ASSIGNED: '#3b82f6',
  CONFIRMED: '#10b981', IN_PROGRESS: '#0ea5e9', COMPLETED: '#16a34a', CANCELLED: '#ef4444',
};
const STATE_LABELS_AR: Record<string, string> = {
  REQUESTED: 'تم الإنشاء', MATCHING: 'جاري البحث', ASSIGNED: 'تم التعيين',
  CONFIRMED: 'تم التأكيد', IN_PROGRESS: 'قيد التنفيذ', COMPLETED: 'مكتمل', CANCELLED: 'ملغي',
};
const KIND_LABELS_AR: Record<string, string> = {
  pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', nursing: 'رعاية منزلية', consultation: 'استشارة',
};

/**
 * UNIFIED TRACKING SCREEN
 * Single screen replaces:
 *   /pharmacy/order/*  /labs/booking/*  /radiology/*  /home-care/*  /care/*
 * Backed by the unified booking-flow contract.
 */
export default function Tracking() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<any>(null);
  const [timeline, setTimeline] = useState<any>(null);
  const [invoice, setInvoice] = useState<any>(null);
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);

  // Phase 3: Guard against missing/invalid params (never blank screen)
  const validType = ['pharmacy', 'lab', 'radiology', 'nursing', 'consultation'].includes(String(type || ''));
  const paramsValid = !!type && !!id && validType;

  const load = useCallback(async () => {
    if (!paramsValid) return;
    try {
      const [s, tl, inv, pay] = await Promise.all([
        api.bookingFlow.status(String(type), String(id)),
        api.bookingFlow.timeline(String(type), String(id)),
        api.bookingOps.invoice(String(type), String(id)).catch(() => null),
        api.bookingOps.payment(String(type), String(id)).catch(() => null),
      ]);
      if (!s) { setFatalError('not_found'); return; }
      setStatus(s); setTimeline(tl); setInvoice(inv); setPayment(pay);
    } catch (e: any) {
      const msg = e?.status === 404 ? 'not_found' : (e?.message || 'fetch_failed');
      setFatalError(msg);
      try { (await import('@/src/components/Toast')).showGlobalToast(msg, 'error'); } catch {}
    }
    finally { setLoading(false); setRefreshing(false); }
  }, [type, id, paramsValid]);

  // Realtime subscription (SSE on web, polling fallback on native)
  const { connected } = useRealtimeBooking(type, id, load, 12000);

  useEffect(() => { load(); }, [load]);
  // Reduced fallback polling — primary updates come via useRealtimeBooking (SSE/socket)
  useEffect(() => {
    const iv = setInterval(load, 45000);
    return () => clearInterval(iv);
  }, [load]);

  const doAction = async (action: string) => {
    try {
      if (action === 'cancel') await api.unifiedBookings.cancel(String(type), String(id), 'user_requested');
      else if (action === 'retry') await api.bookingFlow.retry(String(type), String(id));
      else if (action === 'reschedule') {
        Alert.alert(t('common.info') || 'تعليمة', 'سيتم نقلك لاختيار موعد جديد قريباً.');
        return;
      }
      await load();
      Alert.alert(t('common.success') || 'تم', '');
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };

  if (loading) return <SafeAreaView style={s.center}><ActivityIndicator size="large" /></SafeAreaView>;

  // Phase 3+4: Error states (no blank screens, no silent failures)
  if (!paramsValid) return (
    <SafeAreaView style={s.center}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: '#ef4444', marginBottom: 8 }}>⚠️ معاملات غير صالحة</Text>
      <Text style={{ fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 24, paddingHorizontal: 24 }}>تعذّر فتح شاشة التتبع. الرابط مفقود لنوع الحجز أو معرّفه.</Text>
      <TouchableOpacity onPress={() => router.replace('/bookings' as any)} style={{ backgroundColor: '#0ea5e9', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 }}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>عرض حجوزاتي</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
  if (fatalError) return (
    <SafeAreaView style={s.center}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: '#ef4444', marginBottom: 8 }}>⚠️ تعذّر تحميل الحجز</Text>
      <Text style={{ fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 24, paddingHorizontal: 24 }}>{fatalError === 'not_found' ? 'الحجز غير موجود أو تم حذفه.' : `سبب الخطأ: ${fatalError}`}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity onPress={() => { setFatalError(null); setLoading(true); load(); }} style={{ backgroundColor: '#10b981', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>إعادة المحاولة</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.replace('/bookings' as any)} style={{ backgroundColor: '#0ea5e9', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>حجوزاتي</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
  if (!status) return <SafeAreaView style={s.center}><Text>—</Text></SafeAreaView>;

  const universal = status.universal_state;
  const color = STATE_COLORS[universal] || '#6b7280';

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'تتبع الطلب' }} />
      <ScrollView contentContainerStyle={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {/* NEXT ACTION HIGHLIGHT */}
        {(() => {
          const nextAction = ((): { title: string; subtitle: string; tone: 'info' | 'warn' | 'success' } | null => {
            if (universal === 'COMPLETED') return { title: '✅ تم إنجاز الخدمة', subtitle: 'يمكنك تقييم المزوّد أو طلب استرداد إن لزم', tone: 'success' };
            if (universal === 'CANCELLED') return { title: '⛔ تم إلغاء الحجز', subtitle: 'يمكنك إنشاء حجز جديد من الصفحة الرئيسية', tone: 'warn' };
            if (universal === 'REQUESTED' || universal === 'MATCHING') return { title: '🔍 جاري البحث عن أفضل مزوّد', subtitle: 'سنبدأ تلقائياً بمجرد قبول أحد المزوّدين', tone: 'info' };
            if (universal === 'ASSIGNED') return { title: '👨‍⚕️ تم إسناد المزوّد', subtitle: 'بانتظار تأكيده النهائي للموعد', tone: 'info' };
            if (universal === 'CONFIRMED') return { title: '✓ تم التأكيد', subtitle: payment?.payment_status === 'pending' ? 'يرجى إكمال الدفع لضمان الحجز' : 'الموعد مؤكد', tone: payment?.payment_status === 'pending' ? 'warn' : 'success' };
            if (universal === 'IN_PROGRESS') return { title: '⏱ الخدمة قيد التنفيذ', subtitle: 'سنُحدّث الحالة عند الإنجاز', tone: 'info' };
            return null;
          })();
          if (!nextAction) return null;
          const bg = nextAction.tone === 'success' ? '#dcfce7' : nextAction.tone === 'warn' ? '#fef3c7' : '#dbeafe';
          const fg = nextAction.tone === 'success' ? '#15803d' : nextAction.tone === 'warn' ? '#b45309' : '#1d4ed8';
          return (
            <View style={[s.nextAction, { backgroundColor: bg, borderColor: fg }]}>
              <Text style={[s.nextActionTitle, { color: fg }]}>{nextAction.title}</Text>
              <Text style={[s.nextActionSubtitle, { color: fg }]}>{nextAction.subtitle}</Text>
            </View>
          );
        })()}

        <View style={s.headerCard}>
          <Text style={s.kind}>{KIND_LABELS_AR[status.type] || status.type}</Text>
          <Text style={s.tracking}>#{status.tracking_id}</Text>
          <View style={[s.badge, { backgroundColor: color }]}>
            <Text style={s.badgeText}>{STATE_LABELS_AR[universal] || universal}</Text>
          </View>
          {!!status.total && <Text style={s.total}>الإجمالي: {Math.round(status.total)} ر.س</Text>}
        </View>

        {status.provider && (
          <View style={s.card}>
            <Text style={s.cardTitle}>المزوّد</Text>
            <Text style={s.provName}>{status.provider.name_ar || status.provider.name_en || '—'}</Text>
            {!!status.provider.city && <Text style={s.muted}>{status.provider.city}</Text>}
            {!!status.provider.phone && <Text style={s.muted}>📞 {status.provider.phone}</Text>}
          </View>
        )}

        {!!status.failure_state && (
          <View style={[s.card, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}>
            <Text style={[s.cardTitle, { color: '#b91c1c' }]}>⚠ تعذّر إيجاد مزوّد</Text>
            <Text style={s.muted}>{status.failure_state}</Text>
          </View>
        )}

        <View style={s.card}>
          <Text style={s.cardTitle}>مراحل التنفيذ</Text>
          {(status.steps || []).map((st: any, i: number) => (
            <View key={st.key} style={s.step}>
              <View style={[s.dot, { backgroundColor: st.reached ? STATE_COLORS[st.key] || '#3b82f6' : '#d1d5db' }]} />
              <Text style={[s.stepLabel, !st.reached && s.stepLabelMuted]}>{st.label}</Text>
            </View>
          ))}
        </View>

        {!!(status.next_actions?.length || status.recovery_options?.length) && (
          <View style={s.actions}>
            {status.next_actions?.includes('cancel') && (
              <TouchableOpacity style={[s.btn, s.btnDanger]} onPress={() => doAction('cancel')}>
                <Text style={s.btnText}>إلغاء</Text>
              </TouchableOpacity>
            )}
            {status.next_actions?.includes('reschedule') && (
              <TouchableOpacity style={[s.btn, s.btnNeutral]} onPress={() => doAction('reschedule')}>
                <Text style={s.btnText}>إعادة جدولة</Text>
              </TouchableOpacity>
            )}
            {(status.next_actions?.includes('retry') || status.recovery_options?.includes('retry_broadcast')) && (
              <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => doAction('retry')}>
                <Text style={s.btnText}>إعادة المحاولة</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={s.card}>
          <Text style={s.cardTitle}>سجل الأحداث</Text>
          {(timeline?.events || []).slice().reverse().map((e: any, i: number) => (
            <View key={i} style={s.eventRow}>
              <Text style={s.evtType}>{e.type}</Text>
              <Text style={s.muted}>{new Date(e.createdAt).toLocaleString('ar')}</Text>
              {!!e.reason_code && <Text style={s.muted}>السبب: {e.reason_code}</Text>}
            </View>
          ))}
          {(timeline?.events || []).length === 0 && <Text style={s.muted}>لا توجد أحداث بعد.</Text>}
        </View>

        {invoice && <InvoiceCard invoice={invoice} payment={payment} bookingType={String(type)} bookingId={String(id)} onChanged={load} />}

        <DocsUploader bookingType={String(type)} bookingId={String(id)} purpose={status.type === 'pharmacy' ? 'prescription' : status.type === 'radiology' ? 'referral' : 'other'} title="المستندات والمرفقات" />

        {status.type === 'pharmacy' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>إجراءات الصيدلية</Text>
            <TouchableOpacity style={[s.btn, s.btnNeutral]} onPress={() => router.push(`/pharmacy/reorder/${id}` as any)}>
              <Text style={s.btnText}>إعادة الطلب</Text>
            </TouchableOpacity>
          </View>
        )}
        {status.type === 'consultation' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>إجراءات الاستشارة</Text>
            <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => Alert.alert('قريباً', 'مكالمة الفيديو ستكون متاحة قريباً')}>
              <Text style={s.btnText}>📹 الانضمام للمكالمة</Text>
            </TouchableOpacity>
          </View>
        )}
        {status.type === 'lab' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>تعليمات التحضير</Text>
            <Text style={s.muted}>• الصيام 8-12 ساعة قبل بعض التحاليل.</Text>
            <Text style={s.muted}>• إحضار الهوية وبطاقة التأمين.</Text>
          </View>
        )}
        {status.type === 'radiology' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>تعليمات التحضير</Text>
            <Text style={s.muted}>• إذا كانت الأشعة بالصبغة: صيام 4-6 ساعات.</Text>
            <Text style={s.muted}>• إحضار التحويل الطبي إن وُجد.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 12 },
  headerCard: { backgroundColor: '#fff', padding: 16, borderRadius: 16, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#e5e7eb' },
  kind: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  tracking: { fontSize: 12, color: '#9ca3af' },
  badge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, marginTop: 6 },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  total: { fontSize: 14, fontWeight: '700', color: '#111827', marginTop: 4 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 6 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 4 },
  provName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  muted: { fontSize: 12, color: '#6b7280' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  stepLabel: { fontSize: 14, color: '#111827', fontWeight: '600' },
  stepLabelMuted: { color: '#9ca3af', fontWeight: '400' },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { flex: 1, minWidth: 100, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#0ea5e9' },
  btnDanger: { backgroundColor: '#ef4444' },
  btnNeutral: { backgroundColor: '#6b7280' },
  btnText: { color: '#fff', fontWeight: '700' },
  eventRow: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  evtType: { fontWeight: '600', fontSize: 13, color: '#111827' },
  nextAction: { padding: 14, borderRadius: 14, borderWidth: 1.5 },
  nextActionTitle: { fontSize: 15, fontWeight: '800' },
  nextActionSubtitle: { fontSize: 12, marginTop: 4, opacity: 0.9 },
});
