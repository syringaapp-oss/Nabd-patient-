/**
 * Pharmacy Orders Dashboard — 5 tabs (New / Basket Review / Awaiting Approval / In Progress / Completed)
 * Every order belongs to the logged-in pharmacy (backend filters by pharmacy_id).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, FlatList, TextInput } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ShoppingCart, ClipboardCheck, Hourglass, Truck, CheckCircle2, Pill, MapPin, Search, X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

type TabKey = 'incoming' | 'basket' | 'awaiting' | 'progress' | 'completed';
const TABS: { key: TabKey; label: string; icon: any; color: string; fetcher: () => Promise<any> }[] = [
  { key: 'incoming', label: 'جديد', icon: ShoppingCart, color: '#3b82f6', fetcher: () => api.pharmacyOps.incoming() },
  { key: 'basket', label: 'مراجعة السلة', icon: ClipboardCheck, color: '#f59e0b', fetcher: () => api.pharmacyOps.basketReview() },
  { key: 'awaiting', label: 'بانتظار العميل', icon: Hourglass, color: '#a855f7', fetcher: () => api.pharmacyOps.awaitingApproval() },
  { key: 'progress', label: 'جارٍ', icon: Truck, color: '#10b981', fetcher: () => api.pharmacyOps.preparing() },
  { key: 'completed', label: 'مكتملة', icon: CheckCircle2, color: '#22c55e', fetcher: () => api.pharmacyOps.completed() },
];

export default function PharmacyOrders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState<TabKey>('incoming');
  const [data, setData] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<TabKey, number>>({ incoming: 0, basket: 0, awaiting: 0, progress: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = React.useMemo(() => {
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter((o: any) =>
      String(o.id).toLowerCase().includes(q) ||
      String(o.patient_name || '').toLowerCase().includes(q) ||
      String(o.delivery_address?.city || '').toLowerCase().includes(q)
    );
  }, [data, search]);

  const load = useCallback(async (key: TabKey) => {
    try {
      const tab = TABS.find((t) => t.key === key)!;
      const res: any = await tab.fetcher();
      const items = Array.isArray(res) ? res : [];
      setData(items);
      setCounts((c) => ({ ...c, [key]: items.length }));
    } catch { setData([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  const loadAllCounts = useCallback(async () => {
    try {
      const results = await Promise.all(TABS.map((t) => t.fetcher().catch(() => [])));
      const next: any = {};
      TABS.forEach((t, i) => { next[t.key] = Array.isArray(results[i]) ? (results[i] as any[]).length : 0; });
      setCounts(next);
    } catch {}
  }, []);

  useEffect(() => { load(active); }, [active, load]);
  useEffect(() => { loadAllCounts(); const id = setInterval(loadAllCounts, 15000); return () => clearInterval(id); }, [loadAllCounts]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>إدارة الطلبات</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 8, paddingVertical: 8 }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const isActive = active === t.key;
          const count = counts[t.key];
          return (
            <TouchableOpacity key={t.key} onPress={() => setActive(t.key)} style={[s.tab, isActive && { backgroundColor: t.color, borderColor: t.color }]}>
              <Icon color={isActive ? '#fff' : t.color} size={14} />
              <Text style={[s.tabTxt, { color: isActive ? '#fff' : Theme.text }]}>{t.label}</Text>
              {count > 0 && <View style={[s.badge, { backgroundColor: isActive ? 'rgba(255,255,255,0.25)' : t.color + '20' }]}><Text style={[s.badgeTxt, { color: isActive ? '#fff' : t.color }]}>{count}</Text></View>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Search bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 14, marginBottom: 8, backgroundColor: Theme.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: Theme.borderSoft }}>
        <Search color={Theme.textMuted} size={15} />
        <TextInput value={search} onChangeText={setSearch} placeholder="ابحث بالاسم أو رقم الطلب أو المدينة" placeholderTextColor={Theme.textSubtle} style={{ flex: 1, color: Theme.text, fontSize: 12 }} />
        {!!search && <TouchableOpacity onPress={() => setSearch('')}><X color={Theme.textMuted} size={14} /></TouchableOpacity>}
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={filtered}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(active); }} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 32, alignItems: 'center', gap: 8 }}>
              <Pill color={Theme.textMuted} size={32} />
              <Text style={{ color: Theme.textMuted }}>لا توجد طلبات في هذا القسم</Text>
            </GlassCard>
          }
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/(provider)/pharmacy/order/${item.id}` as any)} activeOpacity={0.85}>
              <GlassCard style={s.card}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View style={s.cardIc}><Pill color={Theme.primary} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle} numberOfLines={1}>{item.patient_name || `طلب ${String(item.id).slice(0,6)}`}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      <Text style={s.cardSub}>{(item.items || []).length} صنف</Text>
                      <Text style={[s.cardSub, { color: Theme.primary, fontWeight: '900' }]}>{item.total || 0} SAR</Text>
                      <Text style={[s.cardSub, { fontSize: 10 }]}>{item.payment_method}</Text>
                    </View>
                    {item.delivery_address?.city && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                        <MapPin color={Theme.textMuted} size={11} />
                        <Text style={s.cardSub} numberOfLines={1}>{[item.delivery_address.city, item.delivery_address.district].filter(Boolean).join(' · ')}</Text>
                      </View>
                    )}
                  </View>
                  <View style={[s.statePill, { backgroundColor: stateColor(item).bg }]}>
                    <Text style={[s.stateTxt, { color: stateColor(item).fg }]}>{stateLabel(item)}</Text>
                  </View>
                </View>
              </GlassCard>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenGradient>
  );
}

function stateColor(o: any): { bg: string; fg: string } {
  if (o.basket_review_status === 'submitted_for_patient_approval') return { bg: 'rgba(168,85,247,0.15)', fg: '#a855f7' };
  if (o.state === 'completed' || o.state === 'delivered' || o.state === 'COMPLETED') return { bg: Theme.successSoft, fg: Theme.success };
  if (String(o.state).toLowerCase().includes('cancel')) return { bg: Theme.dangerSoft, fg: Theme.danger };
  if (o.state === 'PREPARING' || o.state === 'preparing') return { bg: 'rgba(16,185,129,0.15)', fg: '#10b981' };
  return { bg: 'rgba(59,130,246,0.15)', fg: '#3b82f6' };
}
function stateLabel(o: any): string {
  if (o.basket_review_status === 'submitted_for_patient_approval') return 'بانتظار';
  if (o.basket_review_status === 'patient_approved') return 'معتمد';
  if (o.state === 'completed' || o.state === 'delivered' || o.state === 'COMPLETED') return 'مكتمل';
  if (String(o.state).toLowerCase().includes('cancel')) return 'ملغي';
  if (o.state === 'PREPARING' || o.state === 'preparing') return 'قيد التجهيز';
  return o.state || 'جديد';
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabTxt: { fontSize: 12, fontWeight: '800' },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, minWidth: 18, alignItems: 'center' },
  badgeTxt: { fontSize: 10, fontWeight: '900' },
  card: { padding: 12, marginBottom: 8 } as any,
  cardIc: { width: 38, height: 38, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  cardSub: { color: Theme.textMuted, fontSize: 11 },
  statePill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  stateTxt: { fontSize: 10, fontWeight: '900' },
});
