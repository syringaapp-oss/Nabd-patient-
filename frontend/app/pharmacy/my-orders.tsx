import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Package, Radio, Truck, CheckCircle2, XCircle, Clock, Building2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi, PharmacyOrderStateLabelAr } from '@/src/api/pharmacy';

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'broadcasting', label: 'جارٍ البث' },
  { key: 'in_fulfillment', label: 'قيد التجهيز' },
  { key: 'out_for_delivery', label: 'في الطريق' },
  { key: 'delivered', label: 'تم التوصيل' },
  { key: 'cancelled', label: 'ملغي' },
];

function timeAgo(d?: string | Date) {
  if (!d) return '';
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m}د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h}س`;
  return `منذ ${Math.floor(h / 24)}ي`;
}

function statusIcon(s: string) {
  if (['broadcasting', 'awaiting_full_acceptance', 'negotiating_substitutes', 'allocating'].includes(s)) return Radio;
  if (['confirmed', 'in_fulfillment', 'partially_allocated', 'fully_allocated'].includes(s)) return Package;
  if (['out_for_delivery'].includes(s)) return Truck;
  if (['delivered', 'completed'].includes(s)) return CheckCircle2;
  if (['cancelled'].includes(s)) return XCircle;
  return Clock;
}

function statusColor(s: string) {
  if (['delivered', 'completed', 'fully_allocated'].includes(s)) return Theme.success;
  if (['cancelled', 'manual_review'].includes(s)) return Theme.danger;
  if (['out_for_delivery'].includes(s)) return Theme.purple;
  if (['broadcasting', 'awaiting_full_acceptance', 'negotiating_substitutes'].includes(s)) return Theme.warning;
  return Theme.primary;
}

export default function MyPharmacyOrders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const load = useCallback(async () => {
    try {
      const data = await pharmacyApi.patient.list();
      setOrders(Array.isArray(data) ? data : []);
    } catch { setOrders([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter || (filter === 'in_fulfillment' && ['confirmed', 'preparing', 'in_fulfillment', 'partially_allocated', 'fully_allocated'].includes(o.status)));

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>طلباتي من الصيدليات</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filters}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTERS}
          keyExtractor={(f) => f.key}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 6 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setFilter(item.key)} style={[styles.fBtn, filter === item.key && styles.fActive]}>
              <Text style={[styles.fTxt, filter === item.key && { color: '#fff' }]}>{item.label}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 30, alignItems: 'center', marginTop: 30 } as any}>
              <Package color={Theme.textSubtle} size={32} />
              <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 12 }}>لا توجد طلبات</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>أنشئ طلباً جديداً من سلة الصيدلية</Text>
            </GlassCard>
          }
          renderItem={({ item }) => <OrderRow order={item} onPress={() => router.push(`/pharmacy/order/${item.id}` as any)} />}
        />
      )}
    </ScreenGradient>
  );
}

function OrderRow({ order, onPress }: any) {
  const Icon = statusIcon(order.status);
  const color = statusColor(order.status);
  const allocs = order.allocations_detail || [];
  const items = order.items || [];
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginBottom: 10 } as any}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.iconBig, { backgroundColor: color + '20' }]}><Icon color={color} size={20} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.cTitle} numberOfLines={1}>طلب #{(order.id || '').slice(0, 6)}</Text>
              <View style={[styles.pill, { backgroundColor: color + '20' }]}>
                <Text style={[styles.pillTxt, { color }]}>{PharmacyOrderStateLabelAr[order.status] || order.status}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Package color={Theme.textMuted} size={12} />
                <Text style={styles.meta}>{items.length} صنف</Text>
              </View>
              {allocs.length > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Building2 color={Theme.textMuted} size={12} />
                  <Text style={styles.meta}>{allocs.length} صيدلية</Text>
                </View>
              )}
              <Text style={styles.meta}>{timeAgo(order.createdAt)}</Text>
            </View>
          </View>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  iconBig: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  filters: { paddingVertical: 8 },
  fBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  fActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  fTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  cTitle: { color: Theme.text, fontSize: 13, fontWeight: '900', flex: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9, fontWeight: '900' },
  meta: { color: Theme.textMuted, fontSize: 11 },
});
