import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, EmptyState, ErrorState } from '@/src/components/States';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function Health() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [rx, setRx] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setRefreshing(true); setErr(null);
    try {
      const [o, r] = await Promise.all([
        api.orders.mine().catch(() => []),
        api.prescriptions.mine().catch(() => []),
      ]);
      setOrders(o); setRx(r);
    } catch (e: any) {
      setErr(e?.message);
    } finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  if (orders === null) return <ScreenGradient><View style={{ paddingTop: insets.top + 80 }}><LoadingState /></View></ScreenGradient>;
  if (err) return <ScreenGradient><View style={{ paddingTop: insets.top + 80 }}><ErrorState message={err} onRetry={load} /></View></ScreenGradient>;

  if (orders.length === 0 && rx.length === 0) {
    return (
      <ScreenGradient>
        <View style={{ paddingTop: insets.top + 80, paddingHorizontal: 18 }}>
          <Text style={styles.title}>{t('health.title')}</Text>
        </View>
        <EmptyState icon="🏥" title={t('health.empty_title')} subtitle={t('health.empty_subtitle')} action={{ label: t('cart.start_shopping'), onPress: () => router.push('/(tabs)/search') }} />
      </ScreenGradient>
    );
  }

  // Merge orders + rx as a timeline
  type Item = { kind: 'order' | 'rx'; id: string; title: string; subtitle?: string; state?: string; at: string; total?: number };
  const timeline: Item[] = [
    ...orders.map((o) => ({ kind: 'order' as const, id: o.id, title: `طلب #${o.id.substring(0, 6)}`, subtitle: `${o.items?.length || 0} عناصر`, state: o.state, at: o.createdAt, total: o.total })),
    ...rx.map((p) => ({ kind: 'rx' as const, id: p.id, title: 'وصفة طبية', subtitle: `${p.items?.length || 0} دواء`, state: p.state, at: p.createdAt })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at));

  return (
    <ScreenGradient>
      <FlatList
        data={timeline}
        keyExtractor={(it) => `${it.kind}-${it.id}`}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: 18, paddingTop: insets.top + 18, paddingBottom: 10 }}>
            <Text style={styles.title}>{t('health.title')}</Text>
            <Text style={styles.sub}>{t('health.timeline')}</Text>
          </View>
        }
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 100, gap: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => item.kind === 'order' ? router.push(`/order/${item.id}` as any) : null}>
            <GlassCard style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
              <View style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: item.kind === 'order' ? 'rgba(34,211,238,0.12)' : 'rgba(167,139,250,0.12)' }}>
                <Text style={{ fontSize: 24 }}>{item.kind === 'order' ? '📦' : '📜'}</Text>
              </View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14 }}>{item.title}</Text>
                {!!item.subtitle && <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{item.subtitle}</Text>}
                <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 4 }}>{new Date(item.at).toLocaleString(isRTL() ? 'ar-SA' : 'en-US')}</Text>
              </View>
              <View style={{ alignItems: isRTL() ? 'flex-start' : 'flex-end' }}>
                {!!item.state && (
                  <View style={[styles.statePill, { backgroundColor: (STATE_COLOR[item.state] || Theme.primary) + '25' }]}>
                    <Text style={{ color: STATE_COLOR[item.state] || Theme.primary, fontSize: 10, fontWeight: '800' }}>{t(`order.state.${item.state}`)}</Text>
                  </View>
                )}
                {!!item.total && <Text style={{ color: Theme.accent, fontWeight: '900', fontSize: 14, marginTop: 6 }}>{item.total} {t('common.currency')}</Text>}
              </View>
            </GlassCard>
          </TouchableOpacity>
        )}
      />
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  sub: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
  statePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
