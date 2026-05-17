import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, FlaskConical, Scan, Heart, FileText } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, EmptyState } from '@/src/components/States';
import { HealthFAB } from '@/src/components/HealthFAB';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

/** HEALTH tab — timeline + lab/radiology/vitals/chronic/reports sections (placeholders + active timeline) */
const SECTIONS = [
  { key: 'lab_results', icon: FlaskConical, color: '#F59E0B' },
  { key: 'radiology', icon: Scan, color: '#EC4899' },
  { key: 'vitals', icon: Heart, color: '#EF4444' },
  { key: 'reports', icon: FileText, color: '#8B5CF6' },
];

export default function Health() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try { setOrders(await api.orders.mine().catch(() => [])); }
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        <Text style={styles.title}>{t('health.title')}</Text>
        <Text style={styles.sub}>{t('app.tagline')}</Text>

        {/* Quick sections */}
        <View style={styles.sectionsGrid}>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <TouchableOpacity key={s.key} style={{ width: '48%' }} onPress={() => router.push(`/coming-soon?svc=${s.key === 'lab_results' ? 'lab' : s.key === 'radiology' ? 'radiology' : 'hospital'}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: s.color + '15', alignItems: 'center', justifyContent: 'center' }}><Icon color={s.color} size={20} /></View>
                  <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, marginTop: 10 }}>{t(`health.section.${s.key}`)}</Text>
                  <Text style={{ color: '#D97706', fontSize: 9, fontWeight: '800', marginTop: 4 }}>{t('svc.coming_soon')}</Text>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Timeline */}
        <Text style={styles.sectionTitle}>{t('health.section.timeline')}</Text>
        {orders === null ? <LoadingState /> :
         orders.length === 0 ? (
          <GlassCard style={{ padding: 24 }}>
            <EmptyState icon="🏥" title={t('health.empty_title')} subtitle={t('health.empty_subtitle')} action={{ label: t('cart.start_shopping'), onPress: () => router.push('/(tabs)/pharmacy') }} />
          </GlassCard>
         ) : (
          <View style={{ gap: 10 }}>
            {orders.map((o) => (
              <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>📦</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{t('orders.order_number', { n: String(o.id).substring(0, 6) })}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>{o.items.length} دواء • {o.total} {t('common.currency')}</Text>
                    <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 3 }}>{new Date(o.createdAt).toLocaleDateString(isRTL() ? 'ar-SA' : 'en-US')}</Text>
                  </View>
                  <View style={[styles.statePill, { backgroundColor: (STATE_COLOR[o.state] || Theme.primary) + '20' }]}>
                    <Text style={{ color: STATE_COLOR[o.state] || Theme.primary, fontSize: 10, fontWeight: '800' }}>{t(`order.state.${o.state}`)}</Text>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
         )}
      </ScrollView>
      <HealthFAB />
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  sub: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
  sectionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  sectionTitle: { color: Theme.text, fontWeight: '800', fontSize: 15, marginTop: 22, marginBottom: 12 },
  statePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
