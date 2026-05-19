import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Linking, Platform, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

export default function PaymentProcess() {
  const { bookingType, bookingId } = useLocalSearchParams<{ bookingType: string; bookingId: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [txn, setTxn] = useState<any>(null);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create intent on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const intent: any = await api.payments.intent(String(bookingType), String(bookingId));
        if (cancelled) return;
        setTxn(intent);
        // Open checkout URL if provided
        if (intent.checkout_url && intent.checkout_url.startsWith('http')) {
          if (Platform.OS === 'web') (globalThis as any).location.assign(intent.checkout_url);
          else Linking.openURL(intent.checkout_url).catch(() => {});
        } else if (intent.gateway === 'mock') {
          // Mock adapter — simulate user paid immediately
          setTimeout(async () => { try { await api.payments.verify(intent.id); } catch {} }, 1500);
        }
      } catch (e: any) { setError(tError(e)); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [bookingType, bookingId]);

  // Poll verification until terminal state
  useEffect(() => {
    if (!txn?.id || polling) return;
    setPolling(true);
    const iv = setInterval(async () => {
      try {
        const t: any = await api.payments.verify(txn.id);
        if (['paid', 'failed', 'cancelled', 'refunded'].includes(t.status)) {
          clearInterval(iv);
          setPolling(false);
          router.replace(`/payment/result/${t.status}?type=${bookingType}&id=${bookingId}` as any);
        }
      } catch {}
    }, 3000);
    // Stop polling after 5 minutes
    setTimeout(() => clearInterval(iv), 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [txn?.id]);

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'معالجة الدفع' }} />
      <View style={s.center}>
        {loading ? (<>
          <ActivityIndicator size="large" color="#0ea5e9" />
          <Text style={s.title}>جاري تجهيز الدفع...</Text>
        </>) : error ? (<>
          <Text style={[s.title, { color: '#ef4444' }]}>فشل في بدء الدفع</Text>
          <Text style={s.subtitle}>{error}</Text>
          <TouchableOpacity style={s.btn} onPress={() => router.back()}><Text style={s.btnText}>الرجوع</Text></TouchableOpacity>
        </>) : (<>
          <ActivityIndicator size="large" color="#0ea5e9" />
          <Text style={s.title}>بانتظار تأكيد الدفع...</Text>
          {!!txn?.checkout_url && txn.checkout_url.startsWith('http') && (
            <Text style={s.subtitle}>اتبع خطوات بوابة الدفع في النافذة التي تم فتحها</Text>
          )}
          <Text style={s.gw}>بوابة: {txn?.gateway || 'غير متاحة'}</Text>
          <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={async () => {
            try { await api.payments.verify(txn.id); } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
          }}><Text style={[s.btnText, { color: '#0ea5e9' }]}>لقد أكملت الدفع</Text></TouchableOpacity>
          <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={() => router.replace(`/tracking/${bookingType}/${bookingId}` as any)}>
            <Text style={[s.btnText, { color: '#6b7280' }]}>التجاوز (سأدفع لاحقاً)</Text>
          </TouchableOpacity>
        </>)}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  title: { fontSize: 16, fontWeight: '800', color: '#111827', textAlign: 'center', marginTop: 12 },
  subtitle: { fontSize: 12, color: '#6b7280', textAlign: 'center' },
  gw: { fontSize: 11, color: '#9ca3af' },
  btn: { paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10, backgroundColor: '#0ea5e9', marginTop: 8 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#e5e7eb' },
  btnText: { color: '#fff', fontWeight: '700' },
});
