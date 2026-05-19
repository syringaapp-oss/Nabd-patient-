import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const STATUS_MAP: Record<string, { icon: string; color: string; title: string; subtitle: string }> = {
  paid: { icon: '✅', color: '#16a34a', title: 'تم الدفع بنجاح', subtitle: 'تم تأكيد حجزك. ستتلقّى إشعارات التحديثات.' },
  failed: { icon: '❌', color: '#ef4444', title: 'فشل الدفع', subtitle: 'تعذّر إتمام الدفع. حاول مرة أخرى.' },
  cancelled: { icon: '⛔', color: '#6b7280', title: 'تم إلغاء الدفع', subtitle: 'ألغيت عملية الدفع.' },
  refunded: { icon: '↩️', color: '#6b7280', title: 'تم الاسترداد', subtitle: 'سيصلك المبلغ خلال أيام عمل قليلة.' },
};

export default function PaymentResult() {
  const { status, type, id } = useLocalSearchParams<{ status: string; type?: string; id?: string }>();
  const router = useRouter();
  const meta = STATUS_MAP[String(status)] || STATUS_MAP.failed;
  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'نتيجة الدفع' }} />
      <View style={s.center}>
        <Text style={[s.icon, { color: meta.color }]}>{meta.icon}</Text>
        <Text style={[s.title, { color: meta.color }]}>{meta.title}</Text>
        <Text style={s.subtitle}>{meta.subtitle}</Text>
        <View style={{ gap: 10, marginTop: 24, width: '100%' }}>
          {type && id ? (
            <TouchableOpacity style={s.btn} onPress={() => router.replace(`/tracking/${type}/${id}` as any)}>
              <Text style={s.btnText}>الانتقال للتتبع</Text>
            </TouchableOpacity>
          ) : null}
          {status === 'failed' && type && id ? (
            <TouchableOpacity style={[s.btn, s.btnSecondary]} onPress={() => router.replace(`/payment/process/${type}/${id}` as any)}>
              <Text style={s.btnText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={() => router.replace('/bookings' as any)}>
            <Text style={[s.btnText, { color: '#0ea5e9' }]}>حجوزاتي</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  icon: { fontSize: 64, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '900', marginBottom: 6 },
  subtitle: { fontSize: 13, color: '#6b7280', textAlign: 'center' },
  btn: { paddingVertical: 13, borderRadius: 10, backgroundColor: '#0ea5e9', alignItems: 'center' },
  btnSecondary: { backgroundColor: '#10b981' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#0ea5e9' },
  btnText: { color: '#fff', fontWeight: '800' },
});
