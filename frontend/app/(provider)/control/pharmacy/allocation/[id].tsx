import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, CheckCircle2, Package, Truck, Clock, MessageSquare, Pill, XCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { DeliveryPanel } from '@/src/components/DeliveryPanel';
import { Theme } from '@/src/theme';
import { pharmacyApi, PharmacyAllocationStateLabelAr } from '@/src/api/pharmacy';

export default function AllocationDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try { setData(await pharmacyApi.allocations.detail(id)); } catch { setData(null); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  if (!data) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>تعذر تحميل الطلب</Text></View></ScreenGradient>;

  const advance = async (fn: () => Promise<any>, msg: string) => {
    setBusy(true);
    try { await fn(); Alert.alert('تم', msg); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); }
  };

  const status = data.status;
  const nextActions: any[] = [];
  if (status === 'pending_review' || status === 'partially_confirmed') nextActions.push({ icon: CheckCircle2, label: 'تأكيد الطلب', color: Theme.success, fn: () => pharmacyApi.allocations.confirm(id!) });
  if (status === 'confirmed') nextActions.push({ icon: Pill, label: 'بدء التجهيز', color: Theme.primary, fn: () => pharmacyApi.allocations.preparing(id!) });
  if (status === 'preparing') nextActions.push({ icon: Package, label: 'جاهز للاستلام', color: Theme.warning, fn: () => pharmacyApi.allocations.ready(id!) });
  if (status === 'ready_for_pickup') nextActions.push({ icon: Truck, label: 'خرج للتوصيل', color: Theme.purple, fn: () => pharmacyApi.allocations.outForDelivery(id!) });
  if (status === 'out_for_delivery') nextActions.push({ icon: CheckCircle2, label: 'تم التوصيل', color: Theme.success, fn: () => pharmacyApi.allocations.delivered(id!) });
  if (!['delivered', 'cancelled', 'rejected', 'expired'].includes(status)) nextActions.push({ icon: XCircle, label: 'إلغاء', color: Theme.danger, fn: () => pharmacyApi.allocations.cancel(id!, 'إلغاء من الصيدلية') });

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تفاصيل الطلب</Text>
        <TouchableOpacity onPress={() => router.push(`/(provider)/control/pharmacy/chat?order_id=${data.order_id}` as any)} style={styles.iconBtn}><MessageSquare color={Theme.primary} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}>
        <GlassCard style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.h2}>طلب #{(data.order_id || '').slice(0, 8)}</Text>
              <Text style={styles.sub}>{PharmacyAllocationStateLabelAr[status] || status}</Text>
            </View>
            <View style={[styles.statePill, { backgroundColor: Theme.primarySoft }]}>
              <Text style={[styles.statePillTxt, { color: Theme.primary }]}>{data.totals?.total || 0} ر.س</Text>
            </View>
          </View>
          <View style={{ marginTop: 12, flexDirection: 'row', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Clock color={Theme.textMuted} size={12} />
              <Text style={styles.metaTxt}>تجهيز ~ {data.estimated_preparation_minutes || 30}د</Text>
            </View>
            {data.distance_km != null && (
              <Text style={styles.metaTxt}>· بعد {data.distance_km}كم</Text>
            )}
          </View>
        </GlassCard>

        <DeliveryPanel alloc={data} />

        <Text style={styles.section}>الأصناف</Text>
        {(data.items || []).map((it: any) => (
          <GlassCard key={it.id} style={{ padding: 12, marginTop: 8 } as any}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{it.name || it.sku}</Text>
                <Text style={styles.itemMeta}>طلب: {it.qty_requested} · عرض: {it.qty_offered} · {it.unit_price ? `${it.unit_price} ر.س` : ''}</Text>
                {it.substitute_for_sku && <Text style={[styles.itemMeta, { color: Theme.primary }]}>بديل عن {it.substitute_for_sku}</Text>}
              </View>
              <View style={[styles.itemPill, { backgroundColor: it.action === 'available' ? Theme.successSoft : it.action === 'substitute' ? Theme.primarySoft : Theme.dangerSoft }]}>
                <Text style={[styles.itemPillTxt, { color: it.action === 'available' ? Theme.success : it.action === 'substitute' ? Theme.primary : Theme.danger }]}>
                  {it.action === 'available' ? 'متوفر' : it.action === 'substitute' ? 'بديل' : 'غير متوفر'}
                </Text>
              </View>
            </View>
          </GlassCard>
        ))}

        {data.order?.delivery_address && (
          <GlassCard style={{ padding: 12, marginTop: 14 } as any}>
            <Text style={styles.section}>عنوان التوصيل</Text>
            <Text style={styles.itemMeta}>{data.order.delivery_address.district} · {data.order.delivery_address.city}</Text>
            {data.order.delivery_address.street && <Text style={styles.itemMeta}>{data.order.delivery_address.street}</Text>}
          </GlassCard>
        )}

        <Text style={styles.section}>الإجراءات</Text>
        {nextActions.map((a, i) => (
          <TouchableOpacity key={i} onPress={() => advance(a.fn, a.label)} disabled={busy} style={[styles.actBtn, { backgroundColor: a.color }]}>
            <a.icon color="#fff" size={16} />
            <Text style={styles.actTxt}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 16, marginBottom: 4 },
  metaTxt: { color: Theme.textMuted, fontSize: 11 },
  itemName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  itemMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  statePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  statePillTxt: { fontSize: 12, fontWeight: '900' },
  itemPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  itemPillTxt: { fontSize: 10, fontWeight: '900' },
  actBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12, marginTop: 8 },
  actTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
