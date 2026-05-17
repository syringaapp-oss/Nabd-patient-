import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, RotateCcw, Package } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState } from '@/src/components/States';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function Reorder() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addToCart } = useApp();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reordering, setReordering] = useState<string | null>(null);

  const load = async () => {
    setRefreshing(true);
    try { setOrders(await api.orders.mine()); }
    catch { setOrders([]); }
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  const addAllToCart = async (o: any) => {
    setReordering(o.id);
    try {
      (o.items || []).forEach((it: any) => addToCart({
        medicine_id: it.medicine_id,
        name_ar: it.name_ar || it.medicine_name_ar || 'منتج',
        name_en: it.name_en || it.medicine_name_en,
        price: it.price || 0,
        qty: it.qty || 1,
      }));
      Alert.alert(t('reorder.add_all_to_cart'), `${(o.items || []).length} × ${t('cart.section.items')}`);
      router.push('/pharmacy/cart' as any);
    } finally { setReordering(null); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('reorder.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      {orders === null ? (
        <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View>
      ) : orders.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="📦" title={t('reorder.no_past')} subtitle={t('reorder.subtitle')} ctaText={t('cart.start_shopping')} onCta={() => router.replace('/(tabs)/pharmacy' as any)} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
          <Text style={{ color: Theme.textMuted, fontSize: 12, marginBottom: 12, marginTop: 4 }}>{t('reorder.subtitle')}</Text>
          <View style={{ gap: 10 }}>
            {orders.map((o) => (
              <GlassCard key={o.id} style={{ padding: 14 }}>
                <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.icon, { backgroundColor: (STATE_COLOR[o.state] || Theme.primary) + '20' }]}>
                    <Package color={STATE_COLOR[o.state] || Theme.primary} size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t('orders.order_number', { n: String(o.id).slice(0, 6) })}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>
                      {t(`order.state.${o.state}`) || o.state} • {(o.items || []).length} {t('cart.section.items')}
                    </Text>
                  </View>
                  <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{o.total} {t('common.currency')}</Text>
                </View>
                {/* item preview */}
                <View style={{ marginTop: 10 }}>
                  {(o.items || []).slice(0, 3).map((it: any, idx: number) => (
                    <Text key={idx} numberOfLines={1} style={{ color: Theme.textMuted, fontSize: 11, paddingVertical: 1 }}>• {it.name_ar || it.medicine_name_ar} × {it.qty}</Text>
                  ))}
                  {(o.items || []).length > 3 && <Text style={{ color: Theme.textMuted, fontSize: 11 }}>+{(o.items || []).length - 3}</Text>}
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <TouchableOpacity onPress={() => router.push(`/order/${o.id}` as any)} style={[styles.btn, { backgroundColor: Theme.bgSoft }]}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 12 }}>{t('common.continue')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => addAllToCart(o)} disabled={reordering === o.id} style={[styles.btn, { backgroundColor: Theme.primary }]}>
                    <RotateCcw color="#fff" size={14} />
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>{reordering === o.id ? '...' : t('reorder.add_all_to_cart')}</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            ))}
          </View>
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12 },
});
