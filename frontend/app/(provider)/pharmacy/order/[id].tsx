/**
 * Pharmacy Incoming Order Detail — Stitch-inspired design.
 * Provider can: Accept Full / Accept Partial / Reject (with reason).
 * Real backend: api.pharmacyOps.orderDetail / accept / reject / partial.
 * Flow:  Orders list  ->  THIS  ->  if partial -> /pharmacy/partial/[id]
 *                                  if accept -> /pharmacy/fulfillment/[id]
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Image, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, XCircle, Package, FileText, User, Clock, Pill, ZoomIn, MessageSquare } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';
import { useSocketEvent } from '@/src/hooks/useSocket';
import { ErrorState, LoadingState } from '@/src/components/StateViews';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const ORANGE = '#924628';
const ORANGE_SOFT = '#FFE9DD';

export default function IncomingOrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [o, setO] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setO(await api.pharmacyOps.orderDetail(String(id))); setErr(null); }
    catch (e: any) { setErr(e?.message || 'تعذر تحميل الطلب'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // Real-time order state updates: if patient cancels or basket is changed
  useSocketEvent('order_event', (payload: any) => {
    if (payload?.order_id === String(id) || payload?.id === String(id)) load();
  });

  const acceptFull = async () => {
    setBusy('accept');
    try {
      await api.pharmacyOps.accept(String(id));
      router.replace(`/(provider)/pharmacy/fulfillment/${id}` as any);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };
  const acceptPartial = () => {
    // Navigate to partial handling screen where user marks unavailable/substitutes per item
    router.push(`/(provider)/pharmacy/partial/${id}` as any);
  };
  const submitReject = async () => {
    if (!rejectReason.trim()) { Alert.alert('السبب مطلوب'); return; }
    setBusy('reject');
    try { await api.pharmacyOps.reject(String(id), rejectReason.trim()); setRejectOpen(false); router.back(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };

  if (loading) return <ScreenGradient><LoadingState message="جارٍ تحميل الطلب..." /></ScreenGradient>;
  if (err && !o) return <ScreenGradient><ErrorState message={err} onRetry={() => { setLoading(true); load(); }} /></ScreenGradient>;
  if (!o) return <ScreenGradient><ErrorState message="الطلب غير موجود أو ليس لديك صلاحية" onRetry={() => { setLoading(true); load(); }} /></ScreenGradient>;

  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const isUrgent = o.priority === 'urgent' || o.is_urgent || !!o.urgent;
  const items = o.items || [];
  const isIncoming = ['CREATED', 'VALIDATED', 'PHARMACY_RECEIVED'].includes(o.state);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.topTitle}>طلب صيدلية #{String(o.id).slice(0, 8).toUpperCase()}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 120 }}>
        {isUrgent && (
          <View style={s.urgentBanner}>
            <AlertTriangle color="#fff" size={16} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13, marginLeft: 6 }}>طلب عاجل — مطلوب الرد خلال 15 دقيقة</Text>
          </View>
        )}

        <GlassCard style={s.headerCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[s.avatarBox, { backgroundColor: TEAL_SOFT }]}><User color={TEAL} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.patientName}>{o.patient_name || 'مريض'}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, alignItems: 'center' }}>
                {!!o.createdAt && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Clock color={Theme.textMuted} size={11} /><Text style={s.metaTxt}>{new Date(o.createdAt).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</Text></View>}
                <View style={s.statePill}><Text style={s.statePillTxt}>{o.state}</Text></View>
              </View>
            </View>
            <Text style={{ color: TEAL, fontWeight: '900', fontSize: 16 }}>{o.total || 0} ر.س</Text>
          </View>
        </GlassCard>

        <Text style={s.section}>الأدوية المطلوبة ({items.length})</Text>
        {items.map((it: any, i: number) => (
          <GlassCard key={i} style={s.itemCard}>
            <View style={[s.itemIcBox, { backgroundColor: TEAL_SOFT }]}><Pill color={TEAL} size={18} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.itemName}>{it.name_ar || it.name}</Text>
              <Text style={s.itemDose}>{it.dose || it.strength || ''} {it.form ? `· ${it.form}` : ''}</Text>
            </View>
            <View style={{ alignItems: 'center', gap: 2 }}>
              <Text style={s.qtyBig}>×{it.qty || 1}</Text>
              <Text style={s.qtyLbl}>الكمية</Text>
            </View>
          </GlassCard>
        ))}

        {!!o.notes && (
          <GlassCard style={[s.notesCard, { borderRightColor: ORANGE, borderRightWidth: 4 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <MessageSquare color={ORANGE} size={14} />
              <Text style={{ color: ORANGE, fontWeight: '900', fontSize: 12 }}>ملاحظات المريض</Text>
            </View>
            <Text style={s.notesTxt}>{o.notes}</Text>
          </GlassCard>
        )}

        {!!(o.prescription?.image_base64 || o.prescription_image) && (
          <>
            <Text style={s.section}>صورة الوصفة</Text>
            <TouchableOpacity activeOpacity={0.9} onPress={() => setZoomOpen(true)}>
              <View style={{ position: 'relative' }}>
                <Image source={{ uri: o.prescription?.image_base64 ? `data:image/jpeg;base64,${o.prescription.image_base64}` : o.prescription_image }} style={s.rxImage} resizeMode="cover" />
                <View style={s.zoomBtn}><ZoomIn color="#fff" size={18} /></View>
              </View>
            </TouchableOpacity>
          </>
        )}

        {!!o.insurance_card_image && (
          <>
            <Text style={s.section}>بطاقة التأمين</Text>
            <Image source={{ uri: o.insurance_card_image }} style={s.rxImage} resizeMode="contain" />
          </>
        )}
      </ScrollView>

      {isIncoming && (
        <View style={[s.actionBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity disabled={!!busy} onPress={() => setRejectOpen(true)} style={[s.actBtn, s.rejectBtn]}>
            <XCircle color={Theme.danger} size={16} />
            <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 12 }}>رفض</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={!!busy} onPress={acceptPartial} style={[s.actBtn, s.partialBtn]}>
            <Package color={ORANGE} size={16} />
            <Text style={{ color: ORANGE, fontWeight: '900', fontSize: 12 }}>قبول جزئي</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={!!busy} onPress={acceptFull} style={[s.actBtn, s.acceptBtn, { flex: 1.4 }]}>
            {busy === 'accept' ? <ActivityIndicator color="#fff" /> : (<>
              <CheckCircle2 color="#fff" size={16} />
              <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>قبول الطلب كاملاً</Text>
            </>)}
          </TouchableOpacity>
        </View>
      )}

      {!isIncoming && (
        <View style={[s.actionBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/fulfillment/${id}` as any)} style={[s.actBtn, s.acceptBtn, { flex: 1 }]}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>متابعة تقدّم التحضير</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal transparent visible={rejectOpen} animationType="slide" onRequestClose={() => setRejectOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOv}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>سبب رفض الطلب</Text>
            <TextInput value={rejectReason} onChangeText={setRejectReason} placeholder="اشرح سبب الرفض ليصل للمريض" placeholderTextColor={Theme.textSubtle} multiline style={s.modalInput} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setRejectOpen(false)} style={[s.actBtn, { backgroundColor: Theme.bgSoft, flex: 1 }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy === 'reject'} onPress={submitReject} style={[s.actBtn, { backgroundColor: Theme.danger, flex: 1.5 }]}>{busy === 'reject' ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>تأكيد الرفض</Text>}</TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal transparent visible={zoomOpen} animationType="fade" onRequestClose={() => setZoomOpen(false)}>
        <View style={s.zoomOv}>
          <TouchableOpacity onPress={() => setZoomOpen(false)} style={s.zoomClose}><XCircle color="#fff" size={28} /></TouchableOpacity>
          {!!(o.prescription?.image_base64 || o.prescription_image) && (
            <Image source={{ uri: o.prescription?.image_base64 ? `data:image/jpeg;base64,${o.prescription.image_base64}` : o.prescription_image }} style={{ width: '95%', height: '85%' }} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  urgentBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ba1a1a', padding: 10, borderRadius: 12, marginBottom: 10 },
  headerCard: { padding: 14 },
  avatarBox: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  patientName: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  metaTxt: { color: Theme.textMuted, fontSize: 11 },
  statePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: TEAL_SOFT },
  statePillTxt: { color: TEAL, fontSize: 9, fontWeight: '900' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  itemCard: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  itemIcBox: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  itemName: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  itemDose: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  qtyBig: { color: TEAL, fontWeight: '900', fontSize: 18 },
  qtyLbl: { color: Theme.textMuted, fontSize: 9 },
  notesCard: { padding: 12, marginTop: 12, backgroundColor: ORANGE_SOFT },
  notesTxt: { color: Theme.text, fontSize: 12, fontStyle: 'italic', lineHeight: 18 },
  rxImage: { width: '100%', height: 220, borderRadius: 12, backgroundColor: Theme.bgSoft },
  zoomBtn: { position: 'absolute', bottom: 10, right: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 8, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  actBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 12 },
  acceptBtn: { backgroundColor: TEAL },
  partialBtn: { backgroundColor: ORANGE_SOFT, borderWidth: 1, borderColor: ORANGE },
  rejectBtn: { backgroundColor: Theme.dangerSoft, borderWidth: 1, borderColor: Theme.danger },
  modalOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  modalTitle: { color: Theme.text, fontSize: 15, fontWeight: '900', marginBottom: 12 },
  modalInput: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, height: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: Theme.borderSoft },
  zoomOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  zoomClose: { position: 'absolute', top: 50, right: 20, zIndex: 2 },
});
