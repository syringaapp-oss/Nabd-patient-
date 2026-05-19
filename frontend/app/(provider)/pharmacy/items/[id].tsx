/**
 * Provider → Pharmacy Order Item Manager
 * Full item-level operations: unavailable / restore / qty / substitute
 * Backend: /api/v2/pharmacy/orders/:id/items/:idx/*
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Pill, X, RotateCcw, Edit3, ArrowLeftRight, Plus, Minus, MessageCircle, MapPin, Phone, User as UserIcon, Send, Truck, Navigation, Check, Circle, Hourglass, Package as PackageIcon, CheckCircle2 } from 'lucide-react-native';
import { Linking } from 'react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function PharmacyOrderItems() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<{ idx: number; mode: 'qty' | 'sub' } | null>(null);
  const [driverModalOpen, setDriverModalOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const o: any = await api.pharmacyItems.orderDetail(String(id));
      setOrder(o);
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر تحميل الطلب');
    } finally { setLoading(false); setRefreshing(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  // Live refresh every 5 seconds while order is active
  useEffect(() => {
    if (!order) return;
    const finalStates = ['completed', 'delivered', 'cancelled', 'COMPLETED', 'DELIVERED', 'CANCELLED'];
    if (finalStates.includes(order.state)) return;
    const t = setInterval(() => load(), 5000);
    return () => clearInterval(t);
  }, [order?.state, load]);

  const act = async (fn: () => Promise<any>) => {
    if (busy) return; setBusy(true);
    try { await fn(); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); } finally { setBusy(false); }
  };

  const submitBasket = () => {
    Alert.alert('إرسال السلة للموافقة', 'سيتم إرسال السلة النهائية إلى العميل للموافقة قبل إتمام الدفع. متابعة؟', [
      { text: 'تراجع' },
      { text: 'إرسال', onPress: () => act(() => api.pharmacyItems.submitBasket(String(id))) },
    ]);
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  if (!order) return null;

  const items = order.items || [];
  const availableCount = items.filter((i: any) => !i.unavailable).length;
  const unavailableCount = items.length - availableCount;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>إدارة الأصناف</Text>
        {order?.patient_phone && (
          <TouchableOpacity onPress={() => Linking.openURL(`tel:${order.patient_phone}`)} style={s.iconBtn}><Phone color={Theme.success} size={18} /></TouchableOpacity>
        )}
        {order?.delivery_address?.lat && (
          <TouchableOpacity onPress={() => Linking.openURL(`https://maps.google.com/?q=${order.delivery_address.lat},${order.delivery_address.lng}`)} style={s.iconBtn}><Navigation color={Theme.primary} size={18} /></TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => router.push(`/chat/pharmacy/${id}` as any)} style={[s.iconBtn, { backgroundColor: Theme.primary }]}><MessageCircle color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        {/* Patient + address summary */}
        <GlassCard style={{ padding: 14, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><UserIcon color={Theme.textMuted} size={14} /><Text style={s.info}>{order.patient_name || 'عميل'}</Text></View>
          {order.patient_phone && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Phone color={Theme.textMuted} size={14} /><Text style={s.info}>{order.patient_phone}</Text></View>}
          {order.delivery_address && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><MapPin color={Theme.textMuted} size={14} /><Text style={s.info} numberOfLines={2}>{[order.delivery_address.city, order.delivery_address.district, order.delivery_address.address].filter(Boolean).join(' · ')}</Text></View>}
          <View style={s.sep} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>طريقة الدفع</Text><Text style={s.val}>{order.payment_method}</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>حالة الدفع</Text><Text style={s.val}>{order.payment_status}</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>الإجمالي</Text><Text style={[s.val, { color: Theme.primary, fontWeight: '900', fontSize: 15 }]}>{order.total || 0} SAR</Text></View>
        </GlassCard>

        {/* ORDER TIMELINE */}
        <Text style={s.section}>تتبع الطلب</Text>
        <OrderTimeline order={order} />

        {/* PREPARATION ACTIONS (only when patient_approved + not yet completed) */}
        {order.basket_review_status === 'patient_approved' && !['completed','delivered','cancelled','COMPLETED'].includes(order.state) && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {order.state === 'pending' || order.state === 'accepted' || order.state === 'PENDING' || order.state === 'ACCEPTED' ? (
              <TouchableOpacity disabled={busy} onPress={() => act(() => api.pharmacyItems.markPreparing(String(id)))} style={[s.actBtn, { backgroundColor: Theme.primary, flex: 1 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.actBtnTxt}>ابدأ التحضير</Text>}
              </TouchableOpacity>
            ) : order.state === 'preparing' || order.state === 'PREPARING' ? (
              <TouchableOpacity disabled={busy} onPress={() => act(() => api.pharmacyItems.markReady(String(id)))} style={[s.actBtn, { backgroundColor: Theme.success, flex: 1 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.actBtnTxt}>جاهز للتسليم</Text>}
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* BASKET SUMMARY */}
        <Text style={s.section}>ملخص الفاتورة</Text>
        <GlassCard style={{ padding: 14, gap: 6 }}>
          {!!order.pre_review_total && order.pre_review_total !== order.total && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>الإجمالي الأصلي</Text><Text style={[s.val, { textDecorationLine: 'line-through', color: Theme.textMuted }]}>{order.pre_review_total} SAR</Text></View>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>الأصناف المتاحة</Text><Text style={s.val}>{availableCount} / {items.length}</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>غير متوفر</Text><Text style={[s.val, { color: Theme.danger }]}>{unavailableCount}</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>بدائل مقترحة</Text><Text style={[s.val, { color: Theme.warning }]}>{items.filter((it: any) => it.is_substitute).length}</Text></View>
          <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 4 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>المجموع الفرعي</Text><Text style={s.val}>{order.subtotal || 0} SAR</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.lbl}>رسوم التوصيل</Text><Text style={s.val}>{order.delivery_fee || 0} SAR</Text></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[s.lbl, { fontWeight: '900', color: Theme.text }]}>الإجمالي النهائي</Text><Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 16 }}>{order.total || 0} SAR</Text></View>
        </GlassCard>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <GlassCard style={{ flex: 1, padding: 10, alignItems: 'center' }}><Text style={[s.bigNum, { color: Theme.success }]}>{availableCount}</Text><Text style={s.lbl}>متاح</Text></GlassCard>
          <GlassCard style={{ flex: 1, padding: 10, alignItems: 'center' }}><Text style={[s.bigNum, { color: Theme.danger }]}>{unavailableCount}</Text><Text style={s.lbl}>غير متوفر</Text></GlassCard>
          <GlassCard style={{ flex: 1, padding: 10, alignItems: 'center' }}><Text style={[s.bigNum, { color: Theme.primary }]}>{items.length}</Text><Text style={s.lbl}>إجمالي</Text></GlassCard>
        </View>

        <Text style={s.section}>الأصناف</Text>
        {items.map((it: any, idx: number) => (
          <GlassCard key={idx} style={[s.item, it.unavailable && { opacity: 0.55 }]}>
            <View style={s.icon}><Pill color={Theme.primary} size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{it.name_ar}{it.is_substitute ? <Text style={{ color: Theme.warning, fontSize: 10 }}>  (بديل)</Text> : null}</Text>
              {it.name_en ? <Text style={s.sub}>{it.name_en}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center' }}>
                <Text style={s.price}>{(it.price || 0) * (it.qty || 1)} SAR</Text>
                <Text style={s.qtyTxt}>× {it.qty}</Text>
                {it.unavailable && <View style={s.badRed}><Text style={s.badRedTxt}>غير متوفر</Text></View>}
              </View>
            </View>
            <View style={{ gap: 6, alignItems: 'flex-end' }}>
              {it.unavailable ? (
                <TouchableOpacity disabled={busy} onPress={() => act(() => api.pharmacyItems.restore(String(id), idx))} style={[s.actMini, { backgroundColor: Theme.successSoft }]}><RotateCcw color={Theme.success} size={14} /></TouchableOpacity>
              ) : (<>
                <TouchableOpacity disabled={busy} onPress={() => setEditing({ idx, mode: 'qty' })} style={[s.actMini, { backgroundColor: Theme.primarySoft }]}><Edit3 color={Theme.primary} size={14} /></TouchableOpacity>
                <TouchableOpacity disabled={busy} onPress={() => setEditing({ idx, mode: 'sub' })} style={[s.actMini, { backgroundColor: 'rgba(245,158,11,0.15)' }]}><ArrowLeftRight color={Theme.warning} size={14} /></TouchableOpacity>
                <TouchableOpacity disabled={busy} onPress={() => Alert.alert('تأكيد', 'تعليم الصنف كغير متوفر؟', [{ text: 'إلغاء' }, { text: 'تأكيد', style: 'destructive', onPress: () => act(() => api.pharmacyItems.markUnavailable(String(id), idx)) }])} style={[s.actMini, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={14} /></TouchableOpacity>
              </>)}
            </View>
          </GlassCard>
        ))}
        <View style={{ height: 80 }} />
      </ScrollView>

      {/* Submit basket sticky footer */}
      {order.basket_review_status !== 'patient_approved' && order.basket_review_status !== 'patient_rejected' && (
        <View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft, paddingBottom: Math.max(insets.bottom, 12) }]}>
          {order.basket_review_status === 'submitted_for_patient_approval' ? (
            <View style={{ alignItems: 'center', padding: 10, backgroundColor: Theme.warningSoft, borderRadius: 12 }}>
              <Text style={{ color: Theme.warning, fontWeight: '900', fontSize: 12 }}>بانتظار موافقة العميل على السلة</Text>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setDriverModalOpen(true)} disabled={busy} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 14, borderRadius: 14, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft }}>
                <Truck color={Theme.text} size={16} /><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>تعيين سائق</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={submitBasket} disabled={busy} style={{ flex: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 14, backgroundColor: Theme.primary }}>
                {busy ? <ActivityIndicator color="#fff" /> : <><Send color="#fff" size={16} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>إرسال السلة</Text></>}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {driverModalOpen && <DriverAssignModal orderId={String(id)} onClose={() => setDriverModalOpen(false)} onAssigned={load} />}

      {editing?.mode === 'qty' && (<QtyModal onClose={() => setEditing(null)} current={items[editing.idx]?.qty || 1} onSave={async (q) => { await act(() => api.pharmacyItems.setQty(String(id), editing!.idx, q)); setEditing(null); }} />)}
      {editing?.mode === 'sub' && (<SubstituteModal onClose={() => setEditing(null)} current={items[editing.idx]} onSave={async (b) => { await act(() => api.pharmacyItems.substitute(String(id), editing!.idx, b)); setEditing(null); }} />)}
    </ScreenGradient>
  );
}

function QtyModal({ current, onClose, onSave }: { current: number; onClose: () => void; onSave: (q: number) => void | Promise<void> }) {
  const [q, setQ] = useState(current);
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <View style={ms.card}>
          <Text style={ms.title}>تعديل الكمية</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginVertical: 14 }}>
            <TouchableOpacity onPress={() => setQ(Math.max(1, q - 1))} style={ms.qBtn}><Minus color={Theme.text} size={20} /></TouchableOpacity>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 32, minWidth: 60, textAlign: 'center' }}>{q}</Text>
            <TouchableOpacity onPress={() => setQ(q + 1)} style={ms.qBtn}><Plus color={Theme.text} size={20} /></TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => onSave(q)} style={[ms.btn, { backgroundColor: Theme.primary, flex: 1.5 }]}><Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text></TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
function SubstituteModal({ current, onClose, onSave }: { current: any; onClose: () => void; onSave: (b: any) => void | Promise<void> }) {
  const [name_ar, setN] = useState('');
  const [price, setP] = useState(String(current?.price || ''));
  const [qty, setQ] = useState(String(current?.qty || 1));
  const [note, setNote] = useState('');
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <View style={ms.card}>
          <Text style={ms.title}>اقتراح بديل</Text>
          <Text style={ms.lbl}>البديل المقترح *</Text>
          <TextInput value={name_ar} onChangeText={setN} placeholder="اسم البديل" placeholderTextColor={Theme.textSubtle} style={ms.input} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Text style={ms.lbl}>السعر</Text><TextInput value={price} onChangeText={setP} keyboardType="decimal-pad" placeholder="15" placeholderTextColor={Theme.textSubtle} style={ms.input} /></View>
            <View style={{ flex: 1 }}><Text style={ms.lbl}>الكمية</Text><TextInput value={qty} onChangeText={setQ} keyboardType="number-pad" placeholder="1" placeholderTextColor={Theme.textSubtle} style={ms.input} /></View>
          </View>
          <Text style={ms.lbl}>ملاحظة</Text>
          <TextInput value={note} onChangeText={setNote} placeholder="سبب الاستبدال" placeholderTextColor={Theme.textSubtle} style={[ms.input, { height: 60 }]} multiline />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => { if (!name_ar.trim()) { Alert.alert('خطأ', 'اسم البديل إجباري'); return; } onSave({ name_ar: name_ar.trim(), price: parseFloat(price) || 0, qty: parseInt(qty, 10) || 1, note: note.trim() || undefined }); }} style={[ms.btn, { backgroundColor: Theme.warning, flex: 1.5 }]}><Text style={{ color: '#fff', fontWeight: '900' }}>إرسال البديل</Text></TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function DriverAssignModal({ orderId, onClose, onAssigned }: { orderId: string; onClose: () => void; onAssigned: () => void }) {
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => { (async () => { try { const d: any = await api.drivers.available(); setDrivers(Array.isArray(d) ? d : []); } catch {} finally { setLoading(false); } })(); }, []);
  const assign = async (driver_id: string) => {
    setBusy(true);
    try { await api.drivers.assignToOrder(orderId, driver_id); onAssigned(); onClose(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل التعيين'); }
    finally { setBusy(false); }
  };
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View style={ms.ov}>
        <View style={[ms.card, { maxHeight: '70%' }]}>
          <Text style={ms.title}>تعيين سائق</Text>
          {loading ? <ActivityIndicator color={Theme.primary} style={{ marginVertical: 20 }} /> : drivers.length === 0 ? (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Truck color={Theme.textMuted} size={28} />
              <Text style={{ color: Theme.textMuted, marginTop: 8 }}>لا يوجد سائقون متاحون حاليا</Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 320 }}>
              {drivers.map((dr: any) => (
                <TouchableOpacity key={dr.driver_id} disabled={busy} onPress={() => assign(dr.driver_id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 6, backgroundColor: Theme.bgSoft, borderRadius: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Truck color={Theme.primary} size={16} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{dr.driver_name || `سائق ${String(dr.driver_id).slice(0,6)}`}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>عمليات اليوم: {dr.deliveries_today || 0} · {dr.status}</Text>
                  </View>
                  <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 12 }}>تعيين</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft, marginTop: 8 }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إغلاق</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function OrderTimeline({ order }: { order: any }) {
  const state = String(order.state || '').toLowerCase();
  const review = order.basket_review_status;
  const stages = [
    { key: 'pending', label: 'مستلم' },
    { key: 'basket', label: 'مراجعة السلة' },
    { key: 'awaiting', label: 'بانتظار العميل' },
    { key: 'paid', label: 'مدفوع' },
    { key: 'preparing', label: 'تحضير' },
    { key: 'ready', label: 'جاهز' },
    { key: 'delivered', label: 'تم التسليم' },
  ];
  const isDone = (k: string): boolean => {
    if (k === 'pending') return true;
    if (k === 'basket') return ['submitted_for_patient_approval', 'patient_approved', 'patient_rejected'].includes(review) || ['preparing', 'ready_for_delivery', 'completed', 'delivered'].includes(state);
    if (k === 'awaiting') return ['patient_approved', 'patient_rejected'].includes(review) || ['preparing', 'ready_for_delivery', 'completed', 'delivered'].includes(state);
    if (k === 'paid') return order.payment_status === 'paid' || ['preparing', 'ready_for_delivery', 'completed', 'delivered'].includes(state);
    if (k === 'preparing') return ['preparing', 'ready_for_delivery', 'completed', 'delivered'].includes(state);
    if (k === 'ready') return ['ready_for_delivery', 'completed', 'delivered'].includes(state);
    if (k === 'delivered') return ['completed', 'delivered'].includes(state);
    return false;
  };
  return (
    <GlassCard style={{ padding: 12 }}>
      {stages.map((stage, i) => {
        const done = isDone(stage.key);
        const isLast = i === stages.length - 1;
        return (
          <View key={stage.key} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ alignItems: 'center', width: 24 }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? Theme.success : Theme.bgSoft, borderWidth: done ? 0 : 1, borderColor: Theme.borderSoft }}>
                {done ? <Check color="#fff" size={11} /> : <Circle color={Theme.textMuted} size={8} />}
              </View>
              {!isLast && <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: done ? Theme.success : Theme.borderSoft, marginVertical: 2 }} />}
            </View>
            <Text style={{ flex: 1, color: done ? Theme.text : Theme.textMuted, fontWeight: done ? '800' : '500', fontSize: 12, marginRight: 8, paddingBottom: 10 }}>{stage.label}</Text>
          </View>
        );
      })}
    </GlassCard>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  info: { color: Theme.text, fontSize: 12, flex: 1 },
  sep: { height: 1, backgroundColor: Theme.borderSoft, marginVertical: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11 },
  val: { color: Theme.text, fontSize: 12, fontWeight: '700' },
  bigNum: { fontSize: 22, fontWeight: '900' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 16, marginBottom: 8 },
  item: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'flex-start' } as any,
  icon: { width: 38, height: 38, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 12 },
  qtyTxt: { color: Theme.textMuted, fontSize: 11 },
  badRed: { backgroundColor: Theme.dangerSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  badRedTxt: { color: Theme.danger, fontSize: 9, fontWeight: '900' },
  actMini: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  actBtn: { padding: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  qBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
});
