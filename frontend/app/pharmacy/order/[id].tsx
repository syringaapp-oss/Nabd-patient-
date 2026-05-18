import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Package, Radio, Truck, CheckCircle2, XCircle, Clock, Building2, Pill, AlertTriangle, MessageSquare, MapPin } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi, PharmacyOrderStateLabelAr, PharmacyAllocationStateLabelAr } from '@/src/api/pharmacy';

const TIMELINE_STEPS = [
  { key: 'broadcasting', label: 'إذاعة', icon: Radio },
  { key: 'allocating', label: 'تخصيص', icon: Building2 },
  { key: 'in_fulfillment', label: 'تجهيز', icon: Package },
  { key: 'out_for_delivery', label: 'في الطريق', icon: Truck },
  { key: 'delivered', label: 'وصل', icon: CheckCircle2 },
];

function stepIndex(status: string) {
  if (['draft', 'intake_processing', 'ready_for_split'].includes(status)) return -1;
  if (['broadcasting', 'awaiting_full_acceptance', 'negotiating_substitutes'].includes(status)) return 0;
  if (['allocating', 'partially_allocated', 'fully_allocated', 'manual_review'].includes(status)) return 1;
  if (['confirmed', 'in_fulfillment'].includes(status)) return 2;
  if (['out_for_delivery'].includes(status)) return 3;
  if (['delivered', 'completed'].includes(status)) return 4;
  return -1;
}

function allocStateColor(s: string) {
  if (['delivered'].includes(s)) return Theme.success;
  if (['rejected', 'cancelled', 'expired'].includes(s)) return Theme.danger;
  if (['out_for_delivery'].includes(s)) return Theme.purple;
  if (['ready_for_pickup', 'preparing'].includes(s)) return Theme.warning;
  if (['confirmed'].includes(s)) return Theme.success;
  return Theme.primary;
}

export default function PatientPharmacyOrderDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try { setOrder(await pharmacyApi.patient.detail(id)); }
    catch { setOrder(null); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);

  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  if (!order) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>تعذر تحميل الطلب</Text></View></ScreenGradient>;

  const allocs = order.allocations_detail || [];
  const items = order.items || [];
  const curStep = stepIndex(order.status);

  // Build item-to-pharmacy map
  const itemPharmacy: Record<string, { alloc: any; item: any }[]> = {};
  for (const a of allocs) {
    for (const ai of (a.items || [])) {
      const k = ai.order_item_id || ai.id;
      if (!itemPharmacy[k]) itemPharmacy[k] = [];
      itemPharmacy[k].push({ alloc: a, item: ai });
    }
  }

  const cancel = async () => {
    Alert.alert('إلغاء الطلب', 'هل أنت متأكد؟', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'إلغاء', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await pharmacyApi.patient.cancel(id!, 'إلغاء من المريض'); await load(); }
        catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الإلغاء'); }
        finally { setBusy(false); }
      } },
    ]);
  };

  const canCancel = !['delivered', 'completed', 'cancelled', 'out_for_delivery'].includes(order.status);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تتبع الطلب</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
      >
        {/* Status header */}
        <GlassCard style={{ padding: 14 }}>
          <Text style={styles.h2}>طلب #{(order.id || '').slice(0, 8)}</Text>
          <Text style={styles.statusBig}>{PharmacyOrderStateLabelAr[order.status] || order.status}</Text>
          <View style={styles.timelineRow}>
            {TIMELINE_STEPS.map((step, i) => {
              const active = i <= curStep;
              const Ico = step.icon;
              return (
                <View key={step.key} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={[styles.stepDot, { backgroundColor: active ? Theme.primary : Theme.bgSoft, borderColor: active ? Theme.primary : Theme.borderSoft }]}>
                    <Ico color={active ? '#fff' : Theme.textSubtle} size={14} />
                  </View>
                  <Text style={[styles.stepLbl, { color: active ? Theme.text : Theme.textSubtle }]} numberOfLines={1}>{step.label}</Text>
                  {i < TIMELINE_STEPS.length - 1 && <View style={[styles.stepLine, { backgroundColor: i < curStep ? Theme.primary : Theme.borderSoft }]} />}
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* Pharmacy split summary */}
        {allocs.length > 0 && (
          <>
            <Text style={styles.section}>توزيع الطلب على الصيدليات ({allocs.length})</Text>
            {allocs.map((a: any) => {
              const availItems = (a.items || []).filter((i: any) => i.action === 'available' || i.action === 'substitute');
              const subItems = (a.items || []).filter((i: any) => i.action === 'substitute');
              const unavail = (a.items || []).filter((i: any) => i.action === 'unavailable');
              const color = allocStateColor(a.status);
              return (
                <GlassCard key={a.id} style={{ padding: 14, marginTop: 8 } as any}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.pBadge, { backgroundColor: color + '20' }]}><Building2 color={color} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pName}>صيدلية #{(a.pharmacy_account_id || '').slice(0, 6)}</Text>
                      <View style={[styles.pill, { backgroundColor: color + '20', alignSelf: 'flex-start', marginTop: 4 }]}>
                        <Text style={[styles.pillTxt, { color }]}>{PharmacyAllocationStateLabelAr[a.status] || a.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.pTotal}>{a.totals?.total || 0} ر.س</Text>
                  </View>
                  <View style={styles.pStats}>
                    <Stat label="متوفر" val={availItems.length - subItems.length} color={Theme.success} />
                    <Stat label="بديل" val={subItems.length} color={Theme.primary} />
                    <Stat label="غير متوفر" val={unavail.length} color={Theme.danger} />
                    {a.estimated_preparation_minutes != null && <Stat label="تجهيز (د)" val={a.estimated_preparation_minutes} color={Theme.warning} />}
                  </View>
                  {a.delivery?.courier_name && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <Truck color={Theme.purple} size={12} />
                      <Text style={styles.meta}>{a.delivery.courier_name}</Text>
                    </View>
                  )}
                </GlassCard>
              );
            })}
          </>
        )}

        {/* Per-item breakdown */}
        <Text style={styles.section}>الأصناف ({items.length})</Text>
        {items.map((it: any) => {
          const matches = itemPharmacy[it.id] || [];
          const hasAvail = matches.some(m => m.item.action === 'available' || m.item.action === 'substitute');
          const isSubstituted = matches.some(m => m.item.action === 'substitute');
          const unavail = !hasAvail && matches.length > 0;
          const pending = matches.length === 0;
          const color = isSubstituted ? Theme.primary : hasAvail ? Theme.success : unavail ? Theme.danger : Theme.warning;
          const lbl = isSubstituted ? 'بديل مقترح' : hasAvail ? 'متوفر' : unavail ? 'غير متوفر' : 'بانتظار';
          return (
            <GlassCard key={it.id} style={{ padding: 12, marginTop: 8 } as any}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pill color={color} size={16} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{it.name_ar || it.raw_name || it.matched_sku}</Text>
                  <Text style={styles.itemMeta}>{it.dosage ? `${it.dosage} · ` : ''}الكمية: {it.qty}</Text>
                </View>
                <View style={[styles.pill, { backgroundColor: color + '20' }]}>
                  <Text style={[styles.pillTxt, { color }]}>{lbl}</Text>
                </View>
              </View>
              {matches.map((m, idx) => (
                <View key={idx} style={styles.matchRow}>
                  <Building2 color={Theme.textMuted} size={11} />
                  <Text style={styles.matchTxt}>
                    من صيدلية #{(m.alloc.pharmacy_account_id || '').slice(0, 6)} · {m.item.qty_offered || 0} وحدة
                    {m.item.unit_price ? ` · ${m.item.unit_price} ر.س` : ''}
                  </Text>
                </View>
              ))}
              {isSubstituted && matches.find(m => m.item.substitute_for_sku) && (
                <View style={styles.subBox}>
                  <Text style={styles.subBoxTitle}>بديل مقترح</Text>
                  {matches.filter(m => m.item.action === 'substitute').map((m, i) => (
                    <Text key={i} style={styles.subBoxTxt}>{m.item.name} {m.item.substitute_reason ? `· ${m.item.substitute_reason}` : ''}</Text>
                  ))}
                </View>
              )}
            </GlassCard>
          );
        })}

        {/* Delivery address */}
        {order.delivery_address && (
          <>
            <Text style={styles.section}>عنوان التوصيل</Text>
            <GlassCard style={{ padding: 12, marginTop: 4 } as any}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MapPin color={Theme.primary} size={14} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{order.delivery_address.district} · {order.delivery_address.city}</Text>
                  {order.delivery_address.street && <Text style={styles.itemMeta}>{order.delivery_address.street}</Text>}
                </View>
              </View>
            </GlassCard>
          </>
        )}

        {/* Chat shortcut */}
        <TouchableOpacity onPress={() => router.push(`/(provider)/control/pharmacy/chat?order_id=${order.id}` as any)} style={[styles.actBtn, { backgroundColor: Theme.primary, marginTop: 16 }]}>
          <MessageSquare color="#fff" size={16} />
          <Text style={styles.actTxt}>محادثات البدائل</Text>
        </TouchableOpacity>

        {canCancel && (
          <TouchableOpacity onPress={cancel} disabled={busy} style={[styles.actBtn, { backgroundColor: Theme.danger, marginTop: 8 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : <><XCircle color="#fff" size={16} /><Text style={styles.actTxt}>إلغاء الطلب</Text></>}
          </TouchableOpacity>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function Stat({ label, val, color }: any) {
  return (
    <View style={styles.statBox}>
      <Text style={[styles.statVal, { color }]}>{val}</Text>
      <Text style={styles.statLbl}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  statusBig: { color: Theme.text, fontSize: 18, fontWeight: '900', marginTop: 4 },
  timelineRow: { flexDirection: 'row', marginTop: 16, position: 'relative' },
  stepDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, zIndex: 2 },
  stepLbl: { fontSize: 9, fontWeight: '900', marginTop: 4 },
  stepLine: { position: 'absolute', top: 15, left: '50%', right: '-50%', height: 2, zIndex: 1 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 4 },
  pBadge: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  pTotal: { color: Theme.primary, fontSize: 13, fontWeight: '900' },
  pStats: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  statBox: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, minWidth: 60, alignItems: 'center' },
  statVal: { fontSize: 14, fontWeight: '900' },
  statLbl: { color: Theme.textMuted, fontSize: 9, marginTop: 2 },
  itemName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  itemMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: Theme.borderSoft },
  matchTxt: { color: Theme.textMuted, fontSize: 11, flex: 1 },
  subBox: { marginTop: 8, padding: 8, backgroundColor: Theme.primarySoft, borderRadius: 8 },
  subBoxTitle: { color: Theme.primary, fontSize: 10, fontWeight: '900' },
  subBoxTxt: { color: Theme.text, fontSize: 11, marginTop: 3 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9, fontWeight: '900' },
  meta: { color: Theme.textMuted, fontSize: 11 },
  actBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12 },
  actTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
