import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, ShoppingCart, FileText, Bell, Clock, Pill } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState } from '@/src/components/States';
import { HealthFAB } from '@/src/components/HealthFAB';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/**
 * PHARMACY tab — full pharmacy module:
 * - quick search entry
 * - active orders strip
 * - cart preview
 * - prescriptions section
 * - medication reminders placeholder
 */
export default function PharmacyTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart } = useApp();
  const [q, setQ] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [rx, setRx] = useState<any[]>([]);
  const [meds, setMeds] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const [o, r, m] = await Promise.all([api.orders.mine().catch(() => []), api.prescriptions.mine().catch(() => []), api.medicines.list().catch(() => [])]);
      setOrders(o || []); setRx(r || []); setMeds((m || []).slice(0, 8));
    } finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.state));
  const cartCount = cart.items.reduce((s, i) => s + i.qty, 0);

  const onSearchSubmit = () => router.push(`/(tabs)/search?q=${encodeURIComponent(q)}` as any);

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t('pharmacy.tab.title')}</Text>
            <Text style={styles.sub}>{t('pharmacy.tab.subtitle')}</Text>
          </View>
          {/* Cart icon */}
          <TouchableOpacity onPress={() => router.push('/(tabs)/cart' as any)} style={styles.cartBtn}>
            <ShoppingCart color={Theme.primary} size={20} />
            {cartCount > 0 && <View style={styles.cartBadge}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>{cartCount}</Text></View>}
          </TouchableOpacity>
        </View>

        {/* Search */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/search' as any)} activeOpacity={0.9}>
          <GlassCard style={{ padding: 12, marginTop: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <Text style={{ color: Theme.textMuted, fontSize: 14, flex: 1 }}>{t('home.search_placeholder')}</Text>
          </GlassCard>
        </TouchableOpacity>

        {/* Active orders */}
        {activeOrders.length > 0 && (
          <>
            <Text style={styles.section}>{t('pharmacy.section.active_orders')}</Text>
            <View style={{ gap: 10 }}>
              {activeOrders.slice(0, 3).map((o) => (
                <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.statePulse, { backgroundColor: STATE_COLOR[o.state] || Theme.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t('orders.order_number', { n: String(o.id).substring(0, 6) })}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>{t(`order.state.${o.state}`)} • {o.items.length} دواء</Text>
                    </View>
                    <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{o.total} {t('common.currency')}</Text>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Popular medicines preview */}
        <Text style={styles.section}>{t('home.popular_medicines')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          {meds.map((m) => (
            <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.medCard}>
              <Text style={{ fontSize: 32, textAlign: 'center' }}>💊</Text>
              <Text numberOfLines={2} style={{ color: Theme.text, fontSize: 11, fontWeight: '700', marginTop: 6, minHeight: 30 }}>{m.name_ar}</Text>
              <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13, marginTop: 4 }}>{m.price}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Prescriptions */}
        <Text style={styles.section}>{t('pharmacy.section.prescriptions')}</Text>
        {rx.length === 0 ? (
          <GlassCard style={{ padding: 18 }}>
            <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' }}><FileText color={Theme.accent} size={20} /></View>
              <Text style={{ color: Theme.textMuted, fontSize: 12, flex: 1 }}>{t('health.empty_subtitle')}</Text>
            </View>
          </GlassCard>
        ) : (
          <View style={{ gap: 8 }}>
            {rx.slice(0, 3).map((r) => (
              <GlassCard key={r.id} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <FileText color={Theme.accent} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 12 }}>{r.items?.length || 0} دواء</Text>
              </GlassCard>
            ))}
          </View>
        )}

        {/* Medication reminders — placeholder */}
        <Text style={styles.section}>{t('pharmacy.section.reminders')}</Text>
        <TouchableOpacity onPress={() => router.push('/coming-soon?svc=medication' as any)} activeOpacity={0.85}>
          <GlassCard style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(14,165,233,0.12)', alignItems: 'center', justifyContent: 'center' }}><Clock color={Theme.primary} size={20} /></View>
            <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, flex: 1 }}>{t('svc.medication.name')}</Text>
            <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(245,158,11,0.12)' }}><Text style={{ color: '#D97706', fontSize: 9, fontWeight: '800' }}>{t('svc.coming_soon')}</Text></View>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>
      <HealthFAB />
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  sub: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
  cartBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cartBadge: { position: 'absolute', top: -4, right: -4, width: 20, height: 20, borderRadius: 999, backgroundColor: Theme.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  section: { color: Theme.text, fontWeight: '800', fontSize: 15, marginTop: 22, marginBottom: 10 },
  statePulse: { width: 12, height: 12, borderRadius: 999 },
  medCard: { width: 120, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
});
