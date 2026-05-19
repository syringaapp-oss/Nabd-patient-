import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import { api } from '@/src/api/client';

/** Invoice + payment summary card used in tracking screen. */
export function InvoiceCard({
  invoice, payment, bookingType, bookingId, onChanged,
}: {
  invoice: any;
  payment: any;
  bookingType?: string;
  bookingId?: string;
  onChanged?: () => void;
}) {
  if (!invoice) return null;
  const b = invoice.breakdown || {};
  const statusColor = ({
    paid: '#16a34a', covered: '#16a34a',
    pending: '#f59e0b', cash_on_delivery: '#f59e0b', awaiting_insurance: '#f59e0b',
    failed: '#ef4444', refunded: '#6b7280',
  } as any)[payment?.payment_status] || '#6b7280';
  const statusAr = ({
    paid: 'مدفوع', covered: 'مغطّى تأميناً',
    pending: 'بانتظار الدفع', cash_on_delivery: 'الدفع عند الاستلام',
    awaiting_insurance: 'بانتظار التأمين',
    failed: 'فشل الدفع', refunded: 'مُعاد',
  } as any)[payment?.payment_status] || (payment?.payment_status || '—');

  const insVerifyAr = ({
    pending: 'بانتظار التحقق',
    verified: 'تم التحقق',
    rejected: 'مرفوض',
    not_required: 'غير مطلوب',
  } as any)[payment?.insurance_status || (invoice.payment_method === 'insurance' ? 'pending' : 'not_required')] || null;

  const canRetry = bookingType && bookingId && ['pending', 'failed'].includes(payment?.payment_status) && (invoice.payment_method === 'card' || invoice.payment_method === 'insurance');

  const retryPayment = () => {
    Alert.alert('إعادة المحاولة', invoice.payment_method === 'card' ? 'سيتم توجيهك لبوابة الدفع.' : 'سيتم إعادة إرسال طلب التحقق للتأمين.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'متابعة', onPress: async () => {
        try {
          // Placeholder: real gateway redirect is pending real Stripe/Tap/Moyasar keys.
          // For now, just refresh server state via markPayment 'pending' to trigger re-broadcast.
          await api.bookingOps.markPayment(bookingType!, bookingId!, { status: 'pending' });
          onChanged?.();
          if (invoice.payment_method === 'card') Linking.openURL('https://example.com/pay').catch(() => {});
        } catch (e: any) {
          Alert.alert('خطأ', e?.message || 'تعذّر إعادة المحاولة');
        }
      } },
    ]);
  };

  return (
    <View style={s.card}>
      <View style={s.headerRow}>
        <Text style={s.title}>الفاتورة</Text>
        <View style={[s.badge, { backgroundColor: statusColor }]}>
          <Text style={s.badgeText}>{statusAr}</Text>
        </View>
      </View>
      <View style={s.row}><Text style={s.k}>المبلغ الأساسي</Text><Text style={s.v}>{b.subtotal ?? 0} ر.س</Text></View>
      {b.delivery_fee > 0 && <View style={s.row}><Text style={s.k}>رسوم التوصيل</Text><Text style={s.v}>{b.delivery_fee} ر.س</Text></View>}
      {b.home_visit_fee > 0 && <View style={s.row}><Text style={s.k}>رسوم زيارة منزلية</Text><Text style={s.v}>{b.home_visit_fee} ر.س</Text></View>}
      <View style={s.row}><Text style={s.k}>ضريبة (15%)</Text><Text style={s.v}>{b.tax ?? 0} ر.س</Text></View>
      {b.insurance_discount > 0 && <View style={s.row}><Text style={s.k}>خصم التأمين</Text><Text style={[s.v, { color: '#16a34a' }]}>− {b.insurance_discount} ر.س</Text></View>}
      <View style={[s.row, s.totalRow]}><Text style={s.totalK}>الإجمالي</Text><Text style={s.totalV}>{b.total ?? 0} ر.س</Text></View>
      <View style={s.row}><Text style={s.k}>طريقة الدفع</Text><Text style={s.v}>{({ cash: 'نقدي', card: 'بطاقة', insurance: 'تأمين' } as any)[invoice.payment_method] || invoice.payment_method}</Text></View>
      {!!invoice.insurance_provider && <View style={s.row}><Text style={s.k}>شركة التأمين</Text><Text style={s.v}>{invoice.insurance_provider}</Text></View>}
      {!!insVerifyAr && invoice.payment_method === 'insurance' && (
        <View style={s.row}><Text style={s.k}>حالة اعتماد التأمين</Text><Text style={[s.v, { color: payment?.insurance_status === 'verified' ? '#16a34a' : payment?.insurance_status === 'rejected' ? '#ef4444' : '#f59e0b' }]}>{insVerifyAr}</Text></View>
      )}

      {canRetry && (
        <TouchableOpacity onPress={retryPayment} style={s.retryBtn}>
          <Text style={s.retryText}>{invoice.payment_method === 'card' ? '🔁 إعادة محاولة الدفع' : '🔁 إعادة طلب التحقق'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 6 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: '#111827' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  k: { fontSize: 13, color: '#6b7280' },
  v: { fontSize: 13, color: '#111827', fontWeight: '600' },
  totalRow: { borderTopWidth: 1, borderColor: '#f3f4f6', marginTop: 6, paddingTop: 8 },
  totalK: { fontSize: 14, fontWeight: '700', color: '#111827' },
  totalV: { fontSize: 16, fontWeight: '800', color: '#0ea5e9' },
  retryBtn: { marginTop: 10, paddingVertical: 11, borderRadius: 10, alignItems: 'center', backgroundColor: '#0ea5e9' },
  retryText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
