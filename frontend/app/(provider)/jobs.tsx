import React, { useCallback, useEffect, useState } from 'react';import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

const STATE_COLORS: Record<string, string> = {
  REQUESTED: '#6b7280', MATCHING: '#f59e0b', ASSIGNED: '#3b82f6',
  CONFIRMED: '#10b981', IN_PROGRESS: '#0ea5e9', COMPLETED: '#16a34a', CANCELLED: '#ef4444',
};
const STATE_LABELS_AR: Record<string, string> = {
  REQUESTED: 'مطلوب', MATCHING: 'مطابقة', ASSIGNED: 'مسند', CONFIRMED: 'مؤكد',
  IN_PROGRESS: 'قيد التنفيذ', COMPLETED: 'مكتمل', CANCELLED: 'ملغي',
};
const KIND_LABELS: Record<string, string> = {
  pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', nursing: 'رعاية', consultation: 'استشارة',
};
const CAP_LABEL_AR: Record<string, string> = {
  lab: 'مختبر طبي', radiology: 'مركز أشعة', pharmacy: 'صيدلية', consultation: 'طبيب استشارات', nursing: 'رعاية منزلية',
};
const PAY_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  paid: { label: 'مدفوع', color: '#16a34a' },
  cash_on_delivery: { label: 'الدفع نقداً', color: '#f59e0b' },
  pending: { label: 'بانتظار الدفع', color: '#f59e0b' },
  awaiting_insurance: { label: 'بانتظار التأمين', color: '#f59e0b' },
  covered: { label: 'مغطّى تأميناً', color: '#16a34a' },
  failed: { label: 'فشل الدفع', color: '#ef4444' },
  refunded: { label: 'مُعاد', color: '#6b7280' },
};

/**
 * Unified Provider Jobs inbox — replaces all domain-specific provider screens.
 * Now enriched with: patient identity & contact, payment status, insurance,
 * service address, attachments count.
 */
export default function ProviderJobs() {
  const router = useRouter();
  const [tab, setTab] = useState<'incoming' | 'active' | 'completed'>('incoming');
  const [kindFilter, setKindFilter] = useState<string>('');
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [caps, setCaps] = useState<{ role: string; capabilities: string[] } | null>(null);

  useEffect(() => {
    api.providerJobs.myCapabilities().then((r: any) => setCaps(r)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try { const list = await api.providerJobs.queue(tab, kindFilter || undefined); setJobs(Array.isArray(list) ? list : []); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [tab, kindFilter]);
  useEffect(() => { load(); }, [load]);

  const act = async (kind: string, id: string, action: 'accept' | 'reject' | 'start' | 'complete') => {
    try { await (api.providerJobs as any)[action](kind, id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };

  const markCashReceived = async (kind: string, id: string) => {
    try { await api.bookingOps.markPayment(kind, id, { status: 'paid' }); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };
  const markInsuranceVerified = async (kind: string, id: string) => {
    try { await api.bookingOps.markPayment(kind, id, { insurance_status: 'verified' }); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };

  const dial = (phone?: string | null) => { if (!phone) return; Linking.openURL(`tel:${phone}`).catch(() => {}); };
  const counts = jobs.reduce((acc, j) => { acc[j.kind] = (acc[j.kind] || 0) + 1; return acc; }, {} as Record<string, number>);

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'مهامي' }} />
      {/* Capability label (scoped provider type) */}
      {caps && (
        <View style={s.capBar}>
          <Text style={s.capLabel}>
            {caps.role === 'admin' ? 'إدارة — جميع الأنواع' : caps.capabilities.length > 1 ? `مزوّد متعدد القدرات (${caps.capabilities.length})` : (CAP_LABEL_AR[caps.capabilities[0]] || caps.role)}
          </Text>
          <Text style={s.capSub}>{caps.capabilities.map(c => KIND_LABELS[c] || c).join(' • ')}</Text>
        </View>
      )}
      <View style={s.tabs}>
        {(['incoming', 'active', 'completed'] as const).map(k => (
          <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabActive]} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && s.tabTextActive]}>{k === 'incoming' ? 'واردة' : k === 'active' ? 'نشطة' : 'منجزة'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Domain Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.kindRow}>
        {(['', 'pharmacy', 'lab', 'radiology', 'nursing', 'consultation'] as const).map(k => (
          <TouchableOpacity key={k || 'all'} onPress={() => setKindFilter(k)} style={[s.kindChip, kindFilter === k && s.kindChipActive]}>
            <Text style={[s.kindChipText, kindFilter === k && { color: '#fff' }]}>
              {k === '' ? `الكل (${jobs.length})` : `${KIND_LABELS[k] || k} (${counts[k] || 0})`}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? <ActivityIndicator size="large" style={{ marginTop: 24 }} /> : (
        <ScrollView contentContainerStyle={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {jobs.length === 0 && <Text style={s.empty}>لا توجد مهام في هذه الحالة.</Text>}
          {jobs.map(j => {
            const key = `${j.kind}-${j.id}`;
            const isOpen = !!expanded[key];
            const pay = PAY_STATUS_LABELS[j.payment_status] || { label: j.payment_status || '—', color: '#6b7280' };
            return (
              <View key={key} style={s.jobCard}>
                {/* Header */}
                <View style={s.jobHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.jobKind}>{KIND_LABELS[j.kind] || j.kind}</Text>
                    <Text style={s.jobTitle}>{j.title_ar}</Text>
                  </View>
                  <View style={[s.pill, { backgroundColor: STATE_COLORS[j.universal_state] || '#6b7280' }]}>
                    <Text style={s.pillText}>{STATE_LABELS_AR[j.universal_state] || j.universal_state}</Text>
                  </View>
                </View>

                {/* Patient Row */}
                <View style={s.row}>
                  <Text style={s.muted}>👤 {j.patient_name || 'مريض'}</Text>
                  {j.patient_phone && (
                    <TouchableOpacity onPress={() => dial(j.patient_phone)} hitSlop={8}>
                      <Text style={s.link}>📞 {j.patient_phone}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Pay + Tracking */}
                <View style={s.row}>
                  <Text style={s.muted}>#{String(j.tracking_id).slice(-8).toUpperCase()} · {Math.round(j.total || 0)} ر.س</Text>
                  <View style={[s.payPill, { backgroundColor: pay.color + '22' }]}>
                    <Text style={[s.payPillText, { color: pay.color }]}>{pay.label}</Text>
                  </View>
                </View>

                {/* Insurance */}
                {j.payment_method === 'insurance' && (
                  <Text style={s.insuranceLine}>🏥 {j.insurance_provider || 'تأمين'}{j.insurance_status ? ` · ${j.insurance_status}` : ''}</Text>
                )}

                {/* Scheduled at */}
                {!!j.scheduled_at && <Text style={s.muted}>🗓 {new Date(j.scheduled_at).toLocaleString('ar')}</Text>}

                {/* Attachments badge */}
                {j.attachments_count > 0 && (
                  <Text style={s.muted}>📎 {j.attachments_count} مرفق</Text>
                )}

                {/* Expanded details */}
                {isOpen && (
                  <View style={s.detail}>
                    {!!j.address && (
                      <Text style={s.muted}>📍 {[j.address.address, j.address.district, j.address.city].filter(Boolean).join('، ')}</Text>
                    )}
                    {!!j.service_type && (
                      <Text style={s.muted}>نوع الخدمة: {j.service_type === 'clinic' ? 'عيادة' : j.service_type === 'video' ? 'فيديو' : j.service_type === 'home' ? 'منزلي' : j.service_type}</Text>
                    )}
                  </View>
                )}

                <TouchableOpacity onPress={() => setExpanded({ ...expanded, [key]: !isOpen })} style={s.expandBtn}>
                  <Text style={s.expandText}>{isOpen ? '▲ إخفاء' : '▼ تفاصيل إضافية'}</Text>
                </TouchableOpacity>

                {/* Actions */}
                <View style={s.actions}>
                  {tab === 'incoming' && (
                    <>
                      <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'accept')}><Text style={s.btnText}>قبول</Text></TouchableOpacity>
                      <TouchableOpacity style={[s.btn, s.btnDanger]} onPress={() => act(j.kind, j.id, 'reject')}><Text style={s.btnText}>رفض</Text></TouchableOpacity>
                    </>
                  )}
                  {tab === 'active' && j.universal_state === 'CONFIRMED' && (
                    <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'start')}><Text style={s.btnText}>بدء التنفيذ</Text></TouchableOpacity>
                  )}
                  {tab === 'active' && j.universal_state === 'IN_PROGRESS' && (
                    <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'complete')}><Text style={s.btnText}>إنهاء</Text></TouchableOpacity>
                  )}
                  <TouchableOpacity style={[s.btn, s.btnNeutral]} onPress={() => router.push(`/tracking/${j.kind}/${j.id}` as any)}>
                    <Text style={s.btnText}>تفاصيل</Text>
                  </TouchableOpacity>
                </View>

                {/* Payment operational actions */}
                {(j.payment_method === 'cash' && j.payment_status !== 'paid' && tab === 'active') && (
                  <TouchableOpacity style={[s.opBtn, { backgroundColor: '#16a34a' }]} onPress={() => markCashReceived(j.kind, j.id)}>
                    <Text style={s.opBtnText}>💵 تأكيد استلام المبلغ نقداً</Text>
                  </TouchableOpacity>
                )}
                {(j.payment_method === 'insurance' && j.insurance_status !== 'approved' && j.insurance_status !== 'verified') && (
                  <TouchableOpacity style={[s.opBtn, { backgroundColor: '#0ea5e9' }]} onPress={() => markInsuranceVerified(j.kind, j.id)}>
                    <Text style={s.opBtnText}>🏥 تأكيد اعتماد التأمين</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e7eb' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderColor: '#0ea5e9' },
  tabText: { color: '#6b7280', fontWeight: '600' },
  tabTextActive: { color: '#0ea5e9' },
  kindRow: { paddingHorizontal: 14, paddingVertical: 8, gap: 6 },
  kindChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb' },
  kindChipActive: { backgroundColor: '#0ea5e9', borderColor: '#0ea5e9' },
  kindChipText: { fontSize: 12, fontWeight: '700', color: '#111827' },
  scroll: { padding: 14, gap: 10 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 30 },
  jobCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 6 },
  jobHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  jobKind: { fontSize: 11, color: '#6b7280', fontWeight: '700' },
  jobTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  muted: { fontSize: 12, color: '#6b7280' },
  link: { fontSize: 12, color: '#0ea5e9', fontWeight: '700' },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  payPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  payPillText: { fontSize: 11, fontWeight: '800' },
  insuranceLine: { fontSize: 12, color: '#0ea5e9', fontWeight: '600' },
  detail: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#f3f4f6', gap: 4 },
  expandBtn: { paddingVertical: 4, alignSelf: 'flex-start' },
  expandText: { fontSize: 11, color: '#6b7280', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#10b981' },
  btnDanger: { backgroundColor: '#ef4444' },
  btnNeutral: { backgroundColor: '#6b7280' },
  btnText: { color: '#fff', fontWeight: '700' },
  opBtn: { marginTop: 8, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  opBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  capBar: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#eef2ff', borderBottomWidth: 1, borderColor: '#c7d2fe' },
  capLabel: { fontSize: 13, color: '#3730a3', fontWeight: '900' },
  capSub: { fontSize: 11, color: '#4f46e5', marginTop: 2 },
});
