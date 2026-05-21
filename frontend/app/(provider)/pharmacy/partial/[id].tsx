/**
 * Pharmacy Partial Handling — provider marks items as unavailable, edits qty,
 * or substitutes per item. Then submits the revised basket to patient for approval.
 * Real backend: api.pharmacyOps.itemUnavailable / itemQty / itemSubstitute / submitBasket
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, AlertTriangle, Pill, X, Plus, Minus, Repeat, CheckCircle2, RotateCcw, Send } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const ORANGE = '#924628';
const ORANGE_SOFT = '#FFE9DD';

export default function PartialHandling() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [o, setO] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busyIdx, setBusyIdx] = useState<number | null>(null);
  const [subModal, setSubModal] = useState<{ idx: number; original: any } | null>(null);
  const [subForm, setSubForm] = useState({ name_ar: '', qty: '1', price: '', note: '' });
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try { setO(await api.pharmacyOps.orderDetail(String(id))); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const toggleUnavailable = async (idx: number, currentlyUnavail: boolean) => {
    setBusyIdx(idx);
    try {
      const next = currentlyUnavail ? await api.pharmacyOps.itemRestore(String(id), idx) : await api.pharmacyOps.itemUnavailable(String(id), idx);
      setO(next);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusyIdx(null); }
  };
  const changeQty = async (idx: number, delta: number) => {
    setBusyIdx(idx);
    try {
      const it = (o.items || [])[idx];
      const newQty = Math.max(1, (it.qty || 1) + delta);
      const next = await api.pharmacyOps.itemQty(String(id), idx, newQty);
      setO(next);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusyIdx(null); }
  };
  const openSubstitute = (idx: number) => {
    const it = (o.items || [])[idx];
    setSubForm({ name_ar: '', qty: String(it?.qty || 1), price: String(it?.price || ''), note: `بديل لـ ${it?.name_ar || ''}` });
    setSubModal({ idx, original: it });
  };
  const saveSubstitute = async () => {
    if (!subModal) return;
    if (!subForm.name_ar.trim()) { Alert.alert('اسم البديل مطلوب'); return; }
    try {
      const next = await api.pharmacyOps.itemSubstitute(String(id), subModal.idx, { name_ar: subForm.name_ar.trim(), qty: Number(subForm.qty) || 1, price: Number(subForm.price) || undefined, note: subForm.note });
      setO(next); setSubModal(null);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };
  const submitBasket = async () => {
    setSubmitting(true);
    try {
      await api.pharmacyOps.submitBasket(String(id), note);
      Alert.alert('تم', 'تم إرسال السلة المعدّلة للمريض. سيُنبَّه للمراجعة والموافقة قبل الدفع.', [{ text: 'حسناً', onPress: () => router.replace(`/(provider)/pharmacy/fulfillment/${id}` as any) }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSubmitting(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={TEAL} /></View></ScreenGradient>;
  if (!o) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>الطلب غير موجود</Text></View></ScreenGradient>;

  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const items = o.items || [];
  const unavailCount = items.filter((it: any) => it.unavailable || it.is_unavailable).length;
  const subCount = items.filter((it: any) => it.is_substitute || it.substituted_from).length;
  const newTotal = items.filter((it: any) => !(it.unavailable || it.is_unavailable)).reduce((sum: number, it: any) => sum + (it.price || 0) * (it.qty || 1), 0);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[ss.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={ss.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={ss.topTitle}>معالجة طلب جزئي #{String(id).slice(0, 8)}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}>
        <GlassCard style={[ss.alertCard, { borderColor: ORANGE, borderWidth: 1 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AlertTriangle color={ORANGE} size={18} />
            <Text style={{ color: ORANGE, fontWeight: '900', fontSize: 13 }}>وضع التعديل الجزئي مفعّل</Text>
          </View>
          <Text style={{ color: Theme.text, fontSize: 12, marginTop: 6, lineHeight: 18 }}>عدّل الكميات، علّم النواقص، أو استبدل الأدوية. ثم أرسل السلة للمريض للموافقة قبل الدفع.</Text>
        </GlassCard>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <View style={[ss.statBox, { backgroundColor: Theme.dangerSoft }]}><Text style={[ss.statN, { color: Theme.danger }]}>{unavailCount}</Text><Text style={ss.statL}>غير متوفر</Text></View>
          <View style={[ss.statBox, { backgroundColor: ORANGE_SOFT }]}><Text style={[ss.statN, { color: ORANGE }]}>{subCount}</Text><Text style={ss.statL}>بدائل</Text></View>
          <View style={[ss.statBox, { backgroundColor: TEAL_SOFT }]}><Text style={[ss.statN, { color: TEAL }]}>{newTotal} ر.س</Text><Text style={ss.statL}>الإجمالي الجديد</Text></View>
        </View>

        <Text style={ss.section}>الأدوية ({items.length})</Text>
        {items.map((it: any, idx: number) => {
          const isUnavail = !!(it.unavailable || it.is_unavailable);
          const isSub = !!(it.is_substitute || it.substituted_from);
          return (
            <GlassCard key={idx} style={[ss.itemCard, isUnavail && { opacity: 0.55 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[ss.itemIc, { backgroundColor: isSub ? ORANGE_SOFT : TEAL_SOFT }]}><Pill color={isSub ? ORANGE : TEAL} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={[ss.itemName, isUnavail && { textDecorationLine: 'line-through' }]}>{it.name_ar || it.name}</Text>
                  <Text style={ss.itemDose}>{it.dose || ''} {it.form ? `· ${it.form}` : ''}</Text>
                  {isSub && <Text style={{ color: ORANGE, fontSize: 10, marginTop: 3, fontWeight: '800' }}>بديل · {it.substituted_from?.name_ar || it.note || ''}</Text>}
                </View>
                <Text style={{ color: TEAL, fontWeight: '900', fontSize: 13 }}>{(it.price || 0) * (it.qty || 1)} ر.س</Text>
              </View>
              {!isUnavail && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Theme.borderSoft, gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity onPress={() => changeQty(idx, -1)} disabled={busyIdx === idx} style={ss.qtyBtn}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14, minWidth: 24, textAlign: 'center' }}>{it.qty || 1}</Text>
                    <TouchableOpacity onPress={() => changeQty(idx, 1)} disabled={busyIdx === idx} style={ss.qtyBtn}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity onPress={() => openSubstitute(idx)} style={[ss.miniBtn, { backgroundColor: ORANGE_SOFT, borderColor: ORANGE }]}><Repeat color={ORANGE} size={12} /><Text style={[ss.miniTxt, { color: ORANGE }]}>بديل</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => toggleUnavailable(idx, false)} disabled={busyIdx === idx} style={[ss.miniBtn, { backgroundColor: Theme.dangerSoft, borderColor: Theme.danger }]}>{busyIdx === idx ? <ActivityIndicator color={Theme.danger} size="small" /> : (<><X color={Theme.danger} size={12} /><Text style={[ss.miniTxt, { color: Theme.danger }]}>غير متوفر</Text></>)}</TouchableOpacity>
                  </View>
                </View>
              )}
              {isUnavail && (
                <TouchableOpacity onPress={() => toggleUnavailable(idx, true)} disabled={busyIdx === idx} style={[ss.miniBtn, { backgroundColor: Theme.bgSoft, marginTop: 10, alignSelf: 'flex-end' }]}>{busyIdx === idx ? <ActivityIndicator size="small" /> : (<><RotateCcw color={Theme.textMuted} size={12} /><Text style={[ss.miniTxt, { color: Theme.textMuted }]}>إعادة</Text></>)}</TouchableOpacity>
              )}
            </GlassCard>
          );
        })}

        <Text style={ss.section}>ملاحظة للمريض (اختياري)</Text>
        <TextInput value={note} onChangeText={setNote} placeholder="شرح للمريض عن سبب التعديل" placeholderTextColor={Theme.textSubtle} multiline style={ss.noteInput} />
      </ScrollView>

      <View style={[ss.actionBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity disabled={submitting} onPress={submitBasket} style={[ss.submitBtn, { backgroundColor: TEAL }]}>
          {submitting ? <ActivityIndicator color="#fff" /> : (<>
            <Send color="#fff" size={16} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>إرسال السلة المعدّلة للمريض</Text>
          </>)}
        </TouchableOpacity>
      </View>

      <Modal transparent visible={!!subModal} animationType="slide" onRequestClose={() => setSubModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ss.modalOv}>
          <View style={ss.modalCard}>
            <Text style={ss.modalTitle}>إضافة بديل</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginBottom: 12 }}>بديل لـ: {subModal?.original?.name_ar}</Text>
            <Text style={ss.lbl}>اسم البديل</Text>
            <TextInput value={subForm.name_ar} onChangeText={(v) => setSubForm(p => ({ ...p, name_ar: v }))} placeholder="مثال: Brufen 400mg" placeholderTextColor={Theme.textSubtle} style={ss.input} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={ss.lbl}>الكمية</Text>
                <TextInput value={subForm.qty} onChangeText={(v) => setSubForm(p => ({ ...p, qty: v }))} keyboardType="number-pad" style={ss.input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ss.lbl}>السعر</Text>
                <TextInput value={subForm.price} onChangeText={(v) => setSubForm(p => ({ ...p, price: v }))} keyboardType="number-pad" style={ss.input} />
              </View>
            </View>
            <Text style={ss.lbl}>ملاحظة</Text>
            <TextInput value={subForm.note} onChangeText={(v) => setSubForm(p => ({ ...p, note: v }))} placeholder="سبب الاستبدال" placeholderTextColor={Theme.textSubtle} style={[ss.input, { height: 50 }]} multiline />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <TouchableOpacity onPress={() => setSubModal(null)} style={[ss.submitBtn, { backgroundColor: Theme.bgSoft, flex: 1 }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity onPress={saveSubstitute} style={[ss.submitBtn, { backgroundColor: ORANGE, flex: 1.5 }]}><CheckCircle2 color="#fff" size={16} /><Text style={{ color: '#fff', fontWeight: '900' }}>حفظ البديل</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}

const ss = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  alertCard: { padding: 12, backgroundColor: ORANGE_SOFT },
  statBox: { flex: 1, padding: 12, borderRadius: 12, alignItems: 'center' },
  statN: { fontWeight: '900', fontSize: 16 },
  statL: { color: Theme.textMuted, fontSize: 10, marginTop: 3, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  itemCard: { padding: 12, marginBottom: 8 },
  itemIc: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  itemName: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  itemDose: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  qtyBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  miniTxt: { fontSize: 10, fontWeight: '900' },
  noteInput: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, height: 70, textAlignVertical: 'top', borderWidth: 1, borderColor: Theme.borderSoft },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12 },
  modalOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  modalTitle: { color: Theme.text, fontSize: 15, fontWeight: '900' },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 10, marginBottom: 4, fontWeight: '700' },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
});
