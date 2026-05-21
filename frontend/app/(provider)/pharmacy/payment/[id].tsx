/**
 * Pharmacy Payment & Insurance Action — provider views payment status of an order,
 * handles insurance approval if applicable, and acknowledges receipt of payment.
 * Real backend: api.pharmacyOps.orderDetail + api.payments.listForBooking + api.labs2.updateInsurance (extended)
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, CreditCard, ShieldCheck, AlertTriangle, CheckCircle2, XCircle, Banknote, ReceiptText, FileWarning } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const ORANGE = '#924628';
const ORANGE_SOFT = '#FFE9DD';

export default function PaymentInsuranceAction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [o, setO] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    try {
      const [order, transactions] = await Promise.all([
        api.pharmacyOps.orderDetail(String(id)),
        api.payments.list('pharmacy', String(id)).catch(() => []),
      ]);
      setO(order); setTxns(transactions || []);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // Approve / reject insurance claim (provider side)
  const approveInsurance = async () => {
    setBusy('approve');
    try {
      await api.pharmacyOps.setInsuranceStatus(String(id), 'approved');
      await load();
      Alert.alert('تم', 'تم اعتماد التأمين وفتح إجراء الدفع.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };
  const rejectInsurance = async () => {
    if (!rejectReason.trim()) { Alert.alert('يرجى كتابة سبب الرفض'); return; }
    setBusy('reject');
    try {
      await api.pharmacyOps.setInsuranceStatus(String(id), 'rejected', rejectReason);
      setRejectOpen(false);
      await load();
      Alert.alert('تم', 'تم تسجيل رفض التأمين. سيُبلَّغ المريض لاختيار طريقة دفع بديلة.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };
  const requestPaymentRetry = async () => {
    setBusy('retry');
    try {
      await api.payments.retry('pharmacy', String(id));
      await load();
      Alert.alert('تم', 'تم إرسال طلب إعادة المحاولة للمريض.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={TEAL} /></View></ScreenGradient>;
  if (!o) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>الطلب غير موجود</Text></View></ScreenGradient>;

  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const payStatus = o.payment_status || 'pending';
  const insStatus = o.insurance_status || (o.payment_method === 'insurance' ? 'pending' : null);
  const method = o.payment_method || 'card';
  const latestTxn = txns?.[0];
  const total = o.total || 0;
  const paid = txns.filter((t: any) => t.status === 'paid').reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
  const refunded = txns.filter((t: any) => t.status === 'refunded' || t.status === 'partially_refunded').reduce((sum: number, t: any) => sum + (t.refunded_amount || t.amount || 0), 0);
  const balance = total - paid + refunded;

  const statusColor = payStatus === 'paid' ? TEAL : payStatus === 'failed' ? Theme.danger : ORANGE;
  const statusBg = payStatus === 'paid' ? TEAL_SOFT : payStatus === 'failed' ? Theme.dangerSoft : ORANGE_SOFT;
  const statusLabel = payStatus === 'paid' ? 'مدفوع' : payStatus === 'failed' ? 'فشل الدفع' : payStatus === 'refunded' ? 'مسترد' : 'بانتظار الدفع';

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[ps.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={ps.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={ps.topTitle}>الدفع والتأمين #{String(id).slice(0, 8)}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}>

        <GlassCard style={[ps.bigCard, { backgroundColor: statusBg }]}>
          <View style={{ alignItems: 'center', padding: 6 }}>
            <View style={[ps.bigIc, { backgroundColor: statusColor }]}>
              {payStatus === 'paid' ? <CheckCircle2 color="#fff" size={28} /> : payStatus === 'failed' ? <XCircle color="#fff" size={28} /> : <Banknote color="#fff" size={28} />}
            </View>
            <Text style={{ color: statusColor, fontWeight: '900', fontSize: 18, marginTop: 12 }}>{statusLabel}</Text>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 28, marginTop: 6 }}>{total} <Text style={{ fontSize: 14 }}>ر.س</Text></Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>طريقة الدفع: {method === 'insurance' ? 'تأمين طبي' : method === 'cash' ? 'كاش' : method === 'wallet' ? 'محفظة نبض' : 'بطاقة'}</Text>
          </View>
        </GlassCard>

        {/* Insurance pre-auth */}
        {method === 'insurance' && (
          <>
            <Text style={ps.section}>اعتماد التأمين</Text>
            <GlassCard style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <ShieldCheck color={ORANGE} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{o.insurance_provider || 'شركة التأمين'}</Text>
                <View style={[ps.pill, { backgroundColor: insStatus === 'approved' ? TEAL_SOFT : insStatus === 'rejected' ? Theme.dangerSoft : ORANGE_SOFT }]}>
                  <Text style={{ color: insStatus === 'approved' ? TEAL : insStatus === 'rejected' ? Theme.danger : ORANGE, fontSize: 10, fontWeight: '900' }}>{insStatus === 'approved' ? 'مُعتمد' : insStatus === 'rejected' ? 'مرفوض' : 'بانتظار التحقق'}</Text>
                </View>
              </View>
              {!!o.insurance_member_id && <Text style={{ color: Theme.textMuted, fontSize: 11, marginBottom: 8 }}>رقم العضوية: {o.insurance_member_id}</Text>}
              {insStatus !== 'approved' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <TouchableOpacity disabled={busy === 'approve'} onPress={approveInsurance} style={[ps.btn, { backgroundColor: TEAL, flex: 1.4 }]}>{busy === 'approve' ? <ActivityIndicator color="#fff" /> : (<><CheckCircle2 color="#fff" size={14} /><Text style={[ps.btnTxt, { color: '#fff' }]}>اعتماد التأمين</Text></>)}</TouchableOpacity>
                  <TouchableOpacity onPress={() => setRejectOpen(true)} style={[ps.btn, { backgroundColor: Theme.dangerSoft, borderColor: Theme.danger, borderWidth: 1 }]}><FileWarning color={Theme.danger} size={14} /><Text style={[ps.btnTxt, { color: Theme.danger }]}>رفض</Text></TouchableOpacity>
                </View>
              )}
            </GlassCard>
          </>
        )}

        <Text style={ps.section}>الخلاصة المالية</Text>
        <GlassCard style={{ padding: 14 }}>
          <Row k="إجمالي الطلب" v={`${total} ر.س`} />
          <Row k="المدفوع" v={`${paid} ر.س`} color={TEAL} />
          {refunded > 0 && <Row k="المسترد" v={`${refunded} ر.س`} color={Theme.danger} />}
          <Row k="الرصيد" v={`${balance} ر.س`} color={balance > 0 ? ORANGE : TEAL} bold />
        </GlassCard>

        {/* Transactions */}
        {txns.length > 0 && (
          <>
            <Text style={ps.section}>سجل المعاملات ({txns.length})</Text>
            {txns.map((t: any) => (
              <GlassCard key={t.id} style={ps.txnCard}>
                <View style={[ps.txnIc, { backgroundColor: t.status === 'paid' ? TEAL_SOFT : t.status === 'failed' ? Theme.dangerSoft : ORANGE_SOFT }]}>
                  <ReceiptText color={t.status === 'paid' ? TEAL : t.status === 'failed' ? Theme.danger : ORANGE} size={16} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }}>{t.gateway} · {t.method}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 3 }}>{t.id?.slice(0, 12)} · {new Date(t.createdAt).toLocaleString('ar-SA')}</Text>
                  {!!t.failure_reason && <Text style={{ color: Theme.danger, fontSize: 10, marginTop: 3 }}>{t.failure_reason}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }}>{t.amount} ر.س</Text>
                  <Text style={{ color: t.status === 'paid' ? TEAL : t.status === 'failed' ? Theme.danger : ORANGE, fontSize: 10, fontWeight: '900', marginTop: 3 }}>{t.status}</Text>
                </View>
              </GlassCard>
            ))}
          </>
        )}

        {(payStatus === 'failed' || payStatus === 'pending') && (
          <TouchableOpacity disabled={busy === 'retry'} onPress={requestPaymentRetry} style={[ps.btn, { backgroundColor: ORANGE, marginTop: 20 }]}>{busy === 'retry' ? <ActivityIndicator color="#fff" /> : (<><CreditCard color="#fff" size={14} /><Text style={[ps.btnTxt, { color: '#fff' }]}>إرسال طلب إعادة الدفع للمريض</Text></>)}</TouchableOpacity>
        )}

        <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/fulfillment/${id}` as any)} style={[ps.btn, { backgroundColor: TEAL_SOFT, borderColor: TEAL, borderWidth: 1, marginTop: 10 }]}>
          <CheckCircle2 color={TEAL} size={14} />
          <Text style={[ps.btnTxt, { color: TEAL }]}>العودة لمتابعة الطلب</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal transparent visible={rejectOpen} animationType="slide" onRequestClose={() => setRejectOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ps.modalOv}>
          <View style={ps.modalCard}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15, marginBottom: 12 }}>سبب رفض التأمين</Text>
            <TextInput value={rejectReason} onChangeText={setRejectReason} placeholder="اشرح السبب" placeholderTextColor={Theme.textSubtle} multiline style={ps.input} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setRejectOpen(false)} style={[ps.btn, { backgroundColor: Theme.bgSoft, flex: 1 }]}><Text style={[ps.btnTxt, { color: Theme.textMuted }]}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity disabled={busy === 'reject'} onPress={rejectInsurance} style={[ps.btn, { backgroundColor: Theme.danger, flex: 1.5 }]}>{busy === 'reject' ? <ActivityIndicator color="#fff" /> : <Text style={[ps.btnTxt, { color: '#fff' }]}>تأكيد الرفض</Text>}</TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}

function Row({ k, v, color, bold }: { k: string; v: string; color?: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderColor: Theme.borderSoft }}>
      <Text style={{ color: Theme.textMuted, fontSize: 12, fontWeight: bold ? '900' : '700' }}>{k}</Text>
      <Text style={{ color: color || Theme.text, fontSize: 13, fontWeight: bold ? '900' : '800' }}>{v}</Text>
    </View>
  );
}

const ps = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  bigCard: { padding: 22, alignItems: 'center' },
  bigIc: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12 },
  btnTxt: { fontSize: 12, fontWeight: '900' },
  txnCard: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  txnIc: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modalOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, height: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: Theme.borderSoft },
});
