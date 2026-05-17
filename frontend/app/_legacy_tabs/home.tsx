import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, Calendar, Pill, Sparkles, Heart } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { HealthFAB } from '@/src/components/HealthFAB';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

/**
 * HOME — unified healthcare dashboard. NOT a service grid (that lives in Care/Pharmacy tabs).
 * Shows: greeting, vitals summary stub, active orders, reminders, AI prompt.
 */
export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try { const o = await api.orders.mine().catch(() => []); setOrders((o || []).slice(0, 3)); }
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  const activeOrder = orders.find((o) => !['DELIVERED', 'CANCELLED'].includes(o.state));

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}
      >
        {/* Greeting + tagline */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('home.hello')} 👋</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name || ''}</Text>
          </View>
          <View style={styles.healthBadge}><Heart color={Theme.accent} size={18} /></View>
        </View>

        {/* Health overview card — Apple Health vibe */}
        <GlassCard style={styles.heroBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>{t('app.tagline')}</Text>
            <Text style={styles.heroTitle}>{t('home.hero_title')}</Text>
            <Text style={styles.heroSub}>{t('home.hero_sub')}</Text>
          </View>
        </GlassCard>

        {/* Active order live tracker (if any) */}
        {activeOrder && (
          <TouchableOpacity onPress={() => router.push(`/order/${activeOrder.id}` as any)} activeOpacity={0.85}>
            <GlassCard style={[styles.activeOrder, { borderColor: (STATE_COLOR[activeOrder.state] || Theme.primary) + '50' }]}>
              <View style={[styles.activeDot, { backgroundColor: STATE_COLOR[activeOrder.state] || Theme.primary }]} />
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{t('pharmacy.section.active_orders')}</Text>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 2 }}>{t(`order.state.${activeOrder.state}`)}</Text>
              </View>
              <Text style={{ color: Theme.primary, fontSize: 20 }}>{isRTL() ? '‹' : '›'}</Text>
            </GlassCard>
          </TouchableOpacity>
        )}

        {/* Quick rows — each navigates to relevant tab */}
        <View style={styles.quickRow}>
          <Quick icon={<Pill color={Theme.primary} size={22} />} label={t('home.order_medicine')} onPress={() => router.push('/(tabs)/pharmacy')} bg={Theme.primarySoft} />
          <Quick icon={<Calendar color={Theme.accent} size={22} />} label={t('care.book_appointment')} onPress={() => router.push('/(tabs)/care')} bg={Theme.accentSoft} />
        </View>
        <View style={styles.quickRow}>
          <Quick icon={<Sparkles color="#8B5CF6" size={22} />} label={t('svc.ai.name')} onPress={() => router.push('/coming-soon?svc=ai' as any)} bg="rgba(139,92,246,0.12)" />
          <Quick icon={<AlertTriangle color={Theme.danger} size={22} />} label={t('home.emergency')} onPress={() => router.push('/emergency')} bg={Theme.dangerSoft} />
        </View>
      </ScrollView>
      <HealthFAB />
    </ScreenGradient>
  );
}

function Quick({ icon, label, onPress, bg }: any) {
  return (
    <TouchableOpacity style={{ flex: 1 }} onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 12, flex: 1 }}>{label}</Text>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  greet: { color: Theme.textMuted, fontSize: 13 },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 2 },
  healthBadge: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
  heroBanner: { padding: 20, marginBottom: 16, backgroundColor: '#0EA5E9', borderColor: '#0EA5E9' },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: '#fff', fontWeight: '900', fontSize: 18, marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12, marginTop: 6, lineHeight: 18 },
  activeOrder: { padding: 14, marginBottom: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  activeDot: { width: 12, height: 12, borderRadius: 6 },
  quickRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
});
