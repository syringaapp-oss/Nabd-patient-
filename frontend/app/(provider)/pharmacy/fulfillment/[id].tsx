/**
 * Pharmacy Order Fulfillment Tracking — provider monitors order lifecycle.
 * Shows live state stepper, items, and quick action buttons (Mark Preparing/Ready/Chat).
 * Real backend: api.pharmacyOps.orderDetail / markPreparing / markReady.
 * Polls every 8 seconds for state updates.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, CheckCircle2, Clock, Package, Truck, Home, ShieldCheck, MessageCircle, CreditCard, Pill, User } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';
import { useSocketEvent } from '@/src/hooks/useSocket';
import { ErrorState, LoadingState } from '@/src/components/StateViews';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';

const STAGES: { key: string; label: string; icon: any }[] = [
  { key: 'ACCEPTED', label: 'تم القبول', icon: CheckCircle2 },
  { key: 'PREPARING', label: 'قيد التحضير', icon: Package },
  { key: 'READY_FOR_DISPATCH', label: 'جاهز للتسليم', icon: ShieldCheck },
  { key: 'ASSIGNED_TO_DELIVERY', label: 'تم تعيين سائق', icon: Truck },
  { key: 'OUT_FOR_DELIVERY', label: 'في الطريق', icon: Truck },
  { key: 'DELIVERED', label: 'تم التسليم', icon: Home },
];

export default function OrderFulfillmentTracking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [o, setO] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pollRef = useRef<any>(null);

  const load = useCallback(async (silent = false) => {
    try { setO(await api.pharmacyOps.orderDetail(String(id))); setErr(null); }
    catch (e: any) { if (!silent) setErr(e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // Real-time order updates via Socket.IO (replaces 8s polling)
  useSocketEvent('order_event', (payload: any) => {
    if (payload?.order_id === String(id) || payload?.id === String(id)) load(true);
  });
  // Light fallback poll every 30s to catch missed events
  useEffect(() => {
    pollRef.current = setInterval(() => load(true), 30000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [load]);

  const markPreparing = async () => { setBusy('prep'); try { await api.pharmacyOps.markPreparing(String(id)); await load(true); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } finally { setBusy(null); } };
  const markReady = async () => { setBusy('ready'); try { await api.pharmacyOps.markReady(String(id)); await load(true); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } finally { setBusy(null); } };

  if (loading) return <ScreenGradient><LoadingState message="جارٍ تحميل الطلب..." /></ScreenGradient>;
  if (err && !o) return <ScreenGradient><ErrorState message={err} onRetry={() => { setLoading(true); load(); }} /></ScreenGradient>;
  if (!o) return <ScreenGradient><ErrorState message="الطلب غير موجود" onRetry={() => { setLoading(true); load(); }} /></ScreenGradient>;

  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const currentIdx = STAGES.findIndex((st) => st.key === o.state);
  const isAssigned = ['ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH', 'ASSIGNED_TO_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'PARTIALLY_FULFILLED'].includes(o.state);
  const canChat = isAssigned; // CHAT ONLY AFTER ASSIGNMENT — per business rule
  const items = o.items || [];

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[fs.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={fs.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={fs.topTitle}>تتبّع الطلب #{String(id).slice(0, 8)}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={TEAL} />}>
        <GlassCard style={fs.headCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[fs.icBox, { backgroundColor: TEAL_SOFT }]}><User color={TEAL} size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={fs.patient}>{o.patient_name || 'مريض'}</Text>
              <Text style={fs.meta}>{o.tracking_id || String(o.id).slice(0, 8)}  ·  {(items || []).length} صنف</Text>
            </View>
            <Text style={{ color: TEAL, fontWeight: '900', fontSize: 17 }}>{o.total || 0} ر.س</Text>
          </View>
        </GlassCard>

        <Text style={fs.section}>مراحل التنفيذ</Text>
        <GlassCard style={{ padding: 14 }}>
          {STAGES.map((st, i) => {
            const done = i <= currentIdx;
            const active = i === currentIdx;
            const IconC = st.icon;
            return (
              <View key={st.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <View style={[fs.dot, done && { backgroundColor: TEAL }, active && { borderColor: TEAL, borderWidth: 3 }]}>
                  <IconC color={done ? '#fff' : Theme.textMuted} size={16} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: done ? Theme.text : Theme.textMuted, fontWeight: active ? '900' : '700', fontSize: 13 }}>{st.label}</Text>
                  {active && <Text style={{ color: TEAL, fontSize: 10, fontWeight: '900', marginTop: 2 }}>● المرحلة الحالية</Text>}
                </View>
              </View>
            );
          })}
        </GlassCard>

        <Text style={fs.section}>الإجراءات السريعة</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {o.state === 'ACCEPTED' && (
            <TouchableOpacity disabled={busy === 'prep'} onPress={markPreparing} style={[fs.actBtn, { backgroundColor: TEAL }]}>{busy === 'prep' ? <ActivityIndicator color="#fff" /> : (<><Package color="#fff" size={14} /><Text style={[fs.actTxt, { color: '#fff' }]}>بدء التحضير</Text></>)}</TouchableOpacity>
          )}
          {o.state === 'PREPARING' && (
            <TouchableOpacity disabled={busy === 'ready'} onPress={markReady} style={[fs.actBtn, { backgroundColor: TEAL }]}>{busy === 'ready' ? <ActivityIndicator color="#fff" /> : (<><ShieldCheck color="#fff" size={14} /><Text style={[fs.actTxt, { color: '#fff' }]}>تجهيز للتسليم</Text></>)}</TouchableOpacity>
          )}
          {canChat ? (
            <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/chat/${id}` as any)} style={[fs.actBtn, { backgroundColor: TEAL_SOFT, borderColor: TEAL, borderWidth: 1 }]}><MessageCircle color={TEAL} size={14} /><Text style={[fs.actTxt, { color: TEAL }]}>محادثة المريض</Text></TouchableOpacity>
          ) : (
            <View style={[fs.actBtn, { backgroundColor: Theme.bgSoft, opacity: 0.5 }]}><MessageCircle color={Theme.textMuted} size={14} /><Text style={[fs.actTxt, { color: Theme.textMuted }]}>المحادثة بعد تأكيد التعيين</Text></View>
          )}
          <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/payment/${id}` as any)} style={[fs.actBtn, { backgroundColor: Theme.bgSoft }]}><CreditCard color={Theme.text} size={14} /><Text style={[fs.actTxt, { color: Theme.text }]}>الدفع والتأمين</Text></TouchableOpacity>
        </View>

        <Text style={fs.section}>الأدوية ({items.length})</Text>
        {items.map((it: any, i: number) => (
          <GlassCard key={i} style={fs.itemRow}>
            <View style={[fs.itemIc, { backgroundColor: TEAL_SOFT }]}><Pill color={TEAL} size={16} /></View>
            <View style={{ flex: 1 }}>
              <Text style={fs.itemName}>{it.name_ar || it.name}</Text>
              <Text style={fs.itemDose}>{it.dose || ''} {it.form ? `· ${it.form}` : ''}  ·  ×{it.qty || 1}</Text>
            </View>
            <Text style={{ color: TEAL, fontWeight: '900', fontSize: 12 }}>{(it.price || 0) * (it.qty || 1)} ر.س</Text>
          </GlassCard>
        ))}

        {!!(o.state_history?.length) && (
          <>
            <Text style={fs.section}>سجل التغييرات</Text>
            <GlassCard style={{ padding: 12 }}>
              {o.state_history.map((h: any, i: number) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: i < o.state_history.length - 1 ? 1 : 0, borderColor: Theme.borderSoft }}>
                  <Text style={{ color: Theme.text, fontSize: 12, fontWeight: '700' }}>{h.from ? `${h.from} ← ` : ''}{h.to}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{new Date(h.at).toLocaleString('ar-SA')}</Text>
                </View>
              ))}
            </GlassCard>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const fs = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  headCard: { padding: 14 },
  icBox: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  patient: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  meta: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  dot: { width: 34, height: 34, borderRadius: 17, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  actTxt: { fontSize: 11, fontWeight: '900' },
  itemRow: { padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  itemIc: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  itemName: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  itemDose: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
});
