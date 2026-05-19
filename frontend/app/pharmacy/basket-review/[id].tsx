/**
 * Patient-side basket review screen.
 * Shows pre_review_items (original) vs items (pharmacy-finalized)
 * with approve/reject actions. After approval, payment is enabled.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert, RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Pill, ArrowLeftRight, X, CheckCircle2, AlertTriangle, MessageCircle, CreditCard } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function BasketReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try { const o: any = await api.pharmacyItems.getOrder(String(id)); setOrder(o); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const approve = async () => {
    if (busy) return; setBusy(true);
    try {
      await api.pharmacyItems.approveBasket(String(id));
      Alert.alert('تم التأكيد', 'تم الموافقة على السلة. يمكنك الآن إتمام الدفع.', [
        { text: 'تمام', onPress: () => router.replace(`/payment/checkout?orderId=${id}` as any) },
      ]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); }
  };
  const reject = async () => {
    setBusy(true);
    try {
      await api.pharmacyItems.rejectBasket(String(id), rejectReason || 'لا توجد ملاحظة');
      Alert.alert('تم الرفض', 'تم إلغاء الطلب.', [{ text: 'تمام', onPress: () => router.replace('/bookings' as any) }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); setRejectOpen(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;
  if (!order) return null;

  const status = order.basket_review_status;
  const finalItems = order.items || [];
  const originalItems = order.pre_review_items || [];

  // Compute diff per index
  const diffs = finalItems.map((cur: any, idx: number) => {
    const orig = originalItems[idx] || {};
    if (cur.unavailable) return { kind: 'unavailable', cur, orig };
    if (cur.is_substitute) return { kind: 'substituted', cur, orig };
    if (orig.qty != null && cur.qty !== orig.qty) return { kind: 'qty', cur, orig };
    if (orig.price != null && cur.price !== orig.price) return { kind: 'price', cur, orig };
    return { kind: 'same', cur, orig };
  });
  const changedCount = diffs.filter((d: any) => d.kind !== 'same').length;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>مراجعة السلة</Text>
        <TouchableOpacity onPress={() => router.push(`/chat/pharmacy/${id}` as any)} style={[s.iconBtn, { backgroundColor: Theme.primary }]}><MessageCircle color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 130 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        <GlassCard style={{ padding: 14, gap: 6 }}>
          {status === 'submitted_for_patient_approval' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><AlertTriangle color={Theme.warning} size={18} /><Text style={[s.title2, { color: Theme.warning }]}>تحتاج إلى موافقتك</Text></View>
              <Text style={s.muted}>أجرت الصيدلية {changedCount} تعديلات على سلتك. راجع التغييرات ثم وافق أو ارفض.</Text>
            </>
          ) : status === 'patient_approved' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><CheckCircle2 color={Theme.success} size={18} /><Text style={[s.title2, { color: Theme.success }]}>تمت الموافقة – جاهز للدفع</Text></View>
          ) : (
            <Text style={s.muted}>لا توجد تعديلات تحتاج إلى مراجعتك بعد</Text>
          )}
          {!!order.pharmacy_basket_note && (
            <View style={{ marginTop: 6, padding: 8, backgroundColor: Theme.bgSoft, borderRadius: 8 }}>
              <Text style={[s.muted, { fontSize: 11 }]}>ملاحظة الصيدلية:</Text>
              <Text style={s.txt}>{order.pharmacy_basket_note}</Text>
            </View>
          )}
        </GlassCard>

        <Text style={s.section}>الأصناف النهائية</Text>
        {diffs.map((d: any, idx: number) => (
          <GlassCard key={idx} style={[s.item, d.cur.unavailable && { opacity: 0.55, borderColor: Theme.danger + '40', borderWidth: 1 }]}>
            <View style={[s.icBox, d.kind === 'substituted' && { backgroundColor: 'rgba(245,158,11,0.18)' }]}><Pill color={d.kind === 'substituted' ? Theme.warning : Theme.primary} size={16} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{d.cur.name_ar}</Text>
              {d.kind === 'substituted' && <Text style={[s.muted, { fontSize: 10, color: Theme.warning }]}>بديل عن: {d.orig.name_ar || 'غير معروف'}</Text>}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                <Text style={s.price}>{(d.cur.price || 0) * (d.cur.qty || 1)} SAR</Text>
                <Text style={s.qty}>× {d.cur.qty}</Text>
                {d.kind === 'unavailable' && <View style={[s.badge, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={11} /><Text style={[s.badgeTxt, { color: Theme.danger }]}>غير متوفر</Text></View>}
                {d.kind === 'substituted' && <View style={[s.badge, { backgroundColor: 'rgba(245,158,11,0.15)' }]}><ArrowLeftRight color={Theme.warning} size={11} /><Text style={[s.badgeTxt, { color: Theme.warning }]}>استيبدال</Text></View>}
                {d.kind === 'qty' && <Text style={[s.muted, { color: Theme.warning, fontSize: 10 }]}>(كانت {d.orig.qty})</Text>}
              </View>
            </View>
          </GlassCard>
        ))}

        <GlassCard style={{ padding: 14, marginTop: 10 }}>
          {!!order.pre_review_total && order.pre_review_total !== order.total && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={s.muted}>الإجمالي الأصلي</Text>
              <Text style={[s.muted, { textDecorationLine: 'line-through' }]}>{order.pre_review_total} SAR</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[s.txt, { fontWeight: '900' }]}>الإجمالي النهائي</Text>
            <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 18 }}>{order.total || 0} SAR</Text>
          </View>
        </GlassCard>
      </ScrollView>

      {status === 'submitted_for_patient_approval' && (
        <View style={[s.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableOpacity onPress={() => setRejectOpen(true)} disabled={busy} style={[s.btn, { backgroundColor: Theme.dangerSoft }]}>
            <X color={Theme.danger} size={16} /><Text style={[s.btnTxt, { color: Theme.danger }]}>رفض</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={approve} disabled={busy} style={[s.btn, { backgroundColor: Theme.success, flex: 2 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : <><CheckCircle2 color="#fff" size={16} /><Text style={[s.btnTxt, { color: '#fff' }]}>موافقة وادفع</Text></>}
          </TouchableOpacity>
        </View>
      )}
      {status === 'patient_approved' && (
        <View style={[s.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableOpacity onPress={() => router.push(`/payment/checkout?orderId=${id}` as any)} style={[s.btn, { backgroundColor: Theme.primary, flex: 1 }]}>
            <CreditCard color="#fff" size={16} /><Text style={[s.btnTxt, { color: '#fff' }]}>إتمام الدفع {order.total} SAR</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={rejectOpen} transparent animationType="slide" onRequestClose={() => setRejectOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
          <View style={ms.card}>
            <Text style={ms.title}>سبب الرفض</Text>
            <TextInput value={rejectReason} onChangeText={setRejectReason} placeholder="اكتب سبب رفض السلة" placeholderTextColor={Theme.textSubtle} multiline style={[ms.input, { height: 80 }]} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={() => setRejectOpen(false)} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>تراجع</Text></TouchableOpacity>
              <TouchableOpacity onPress={reject} disabled={busy} style={[ms.btn, { backgroundColor: Theme.danger, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>تأكيد الرفض</Text>}</TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  title2: { fontWeight: '900', fontSize: 14 },
  muted: { color: Theme.textMuted, fontSize: 12 },
  txt: { color: Theme.text, fontSize: 13 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 16, marginBottom: 8 },
  item: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'center' } as any,
  icBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 12 },
  qty: { color: Theme.textMuted, fontSize: 11 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  badgeTxt: { fontSize: 10, fontWeight: '900' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, flexDirection: 'row', gap: 8, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnTxt: { fontWeight: '900', fontSize: 13 },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 10 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft, textAlignVertical: 'top' },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
