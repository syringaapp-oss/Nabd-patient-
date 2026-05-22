import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ErrorState, LoadingState } from '@/src/components/States';
import { Theme, STATE_COLOR, ORDER_FLOW } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useSocketEvent } from '@/src/hooks/useSocket';

export default function OrderTrack() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const poll = useRef<any>(null);

  const load = async (silent = false) => {
    if (!silent) setRefreshing(true);
    try { const o = await api.orders.one(String(id)); setOrder(o); setErr(null); }
    catch (e: any) { setErr(e?.message); }
    finally { if (!silent) setRefreshing(false); }
  };

  useEffect(() => {
    load();
    // Light fallback polling — real-time updates come via Socket.IO below
    poll.current = setInterval(() => load(true), 30000);
    return () => clearInterval(poll.current);
    // eslint-disable-next-line
  }, [id]);
  useSocketEvent('order_event', (payload: any) => {
    if (payload?.order_id === String(id) || payload?.id === String(id)) load(true);
  });

  const cancel = async () => {
    Alert.alert(t('orders.cancel'), 'تأكيد إلغاء الطلب؟', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm') || t('common.ok'), style: 'destructive', onPress: async () => {
        try { await api.orders.cancel(String(id)); load(); } catch (e: any) { Alert.alert(t('common.error'), e?.message); }
      } },
    ]);
  };
  const reorder = async () => {
    try { const o = await api.orders.reorder(String(id)); router.replace(`/order/${o.id}` as any); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };

  if (!order && !err) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><LoadingState /></View></ScreenGradient>;
  if (err && !order) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ErrorState message={err} onRetry={() => load()} /></View></ScreenGradient>;

  const currentIdx = ORDER_FLOW.indexOf(order.state);
  return (
    <ScreenGradient>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <X color={Theme.text} size={20} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>{t('orders.tracking_title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load()} tintColor={Theme.primary} />}>
        <GlassCard style={{ padding: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.orderNo}>{t('orders.order_number', { n: String(order.id).substring(0, 6) })}</Text>
            <View style={[styles.statePill, { backgroundColor: (STATE_COLOR[order.state] || Theme.primary) + '25' }]}>
              <Text style={{ color: STATE_COLOR[order.state] || Theme.primary, fontSize: 12, fontWeight: '900' }}>{t(`order.state.${order.state}`)}</Text>
            </View>
          </View>
          <Text style={styles.placed}>{t('orders.placed_at') || ''}: {new Date(order.createdAt).toLocaleString(isRTL() ? 'ar-SA' : 'en-US')}</Text>
        </GlassCard>

        {/* Timeline */}
        <Text style={styles.section}>{t('orders.timeline_title')}</Text>
        <GlassCard style={{ padding: 18 }}>
          {ORDER_FLOW.map((s, idx) => {
            const reached = currentIdx >= idx;
            const active = idx === currentIdx;
            return (
              <View key={s} style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 6 }}>
                <View style={{ alignItems: 'center', width: 24 }}>
                  <View style={[styles.dot, reached ? { backgroundColor: STATE_COLOR[s] } : { backgroundColor: 'rgba(255,255,255,0.15)' }, active && { transform: [{ scale: 1.4 }] }]} />
                  {idx < ORDER_FLOW.length - 1 && <View style={[styles.line, reached && { backgroundColor: STATE_COLOR[s] + '60' }]} />}
                </View>
                <View style={{ flex: 1, paddingBottom: 6 }}>
                  <Text style={{ color: reached ? Theme.text : Theme.textMuted, fontWeight: active ? '900' : '700', fontSize: 13 }}>{t(`order.state.${s}`)}</Text>
                </View>
              </View>
            );
          })}
        </GlassCard>

        {/* Items */}
        <Text style={styles.section}>{t('common.qty')}</Text>
        <GlassCard style={{ padding: 14 }}>
          {order.items.map((it: any, i: number) => (
            <View key={i} style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingVertical: 6 }}>
              <Text style={{ fontSize: 22, marginHorizontal: 8 }}>💊</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 13 }}>{it.name_ar}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>x{it.qty} • {it.price * it.qty} {t('common.currency')}</Text>
              </View>
              {it.unavailable && <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(248,113,113,0.15)' }}><Text style={{ color: Theme.danger, fontSize: 10 }}>غير متوفر</Text></View>}
            </View>
          ))}
        </GlassCard>

        <GlassCard style={{ padding: 14, marginTop: 12 }}>
          <Row label={t('common.subtotal')} value={`${order.subtotal} ${t('common.currency')}`} />
          <Row label={t('common.delivery_fee')} value={`${order.delivery_fee} ${t('common.currency')}`} />
          <View style={styles.divider} />
          <Row bold label={t('common.total')} value={`${order.total} ${t('common.currency')}`} />
        </GlassCard>

        <View style={{ marginTop: 20, gap: 10 }}>
          {!['DELIVERED', 'CANCELLED'].includes(order.state) && <PrimaryButton title={t('orders.cancel')} variant="danger" onPress={cancel} />}
          {order.state === 'DELIVERED' && <PrimaryButton title={t('orders.reorder')} onPress={reorder} />}
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 13 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.accent : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10, justifyContent: 'space-between' },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '800', fontSize: 16 },
  orderNo: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  statePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  placed: { color: Theme.textMuted, fontSize: 11, marginTop: 8 },
  section: { color: Theme.textMuted, fontWeight: '800', fontSize: 12, marginTop: 18, marginBottom: 8, letterSpacing: 1 },
  dot: { width: 12, height: 12, borderRadius: 999 },
  line: { width: 2, flex: 1, minHeight: 18, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 2 },
  divider: { height: 1, backgroundColor: Theme.border, marginVertical: 8 },
});
