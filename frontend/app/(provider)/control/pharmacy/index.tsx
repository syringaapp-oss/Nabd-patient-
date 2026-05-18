import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Inbox, MapPin, Clock, Package, AlertTriangle, MessageSquare, ChevronLeft, Radio } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi, PharmacyOrderStateLabelAr, PharmacyAllocationStateLabelAr } from '@/src/api/pharmacy';

function timeAgo(d?: string | Date) {
  if (!d) return '';
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m}د`;
  return `منذ ${Math.floor(m / 60)}س`;
}

export default function PharmacyInboxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [allocs, setAllocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'broadcasts' | 'allocations'>('broadcasts');

  const load = useCallback(async () => {
    try {
      const [b, a] = await Promise.all([
        pharmacyApi.broadcasts.list().catch(() => []),
        pharmacyApi.allocations.list().catch(() => []),
      ]);
      setBroadcasts(Array.isArray(b) ? b : []);
      setAllocs(Array.isArray(a) ? a : []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 15_000); return () => clearInterval(t); }, [load]);

  const activeBroadcasts = broadcasts.filter((b: any) => b?.broadcast?.lock_state === 'open');
  const pendingAllocs = allocs.filter((a: any) => ['pending_review', 'partially_confirmed'].includes(a.status));
  const activeAllocs = allocs.filter((a: any) => ['confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery'].includes(a.status));

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>صندوق طلبات الصيدلية</Text>
        <TouchableOpacity onPress={() => router.push('/(provider)/control/pharmacy/shortage')} style={styles.iconBtn}><AlertTriangle color={Theme.warning} size={18} /></TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity onPress={() => setTab('broadcasts')} style={[styles.tabBtn, tab === 'broadcasts' && styles.tabActive]}>
          <Radio color={tab === 'broadcasts' ? '#fff' : Theme.text} size={14} />
          <Text style={[styles.tabTxt, tab === 'broadcasts' && { color: '#fff' }]}>بث جديد ({activeBroadcasts.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('allocations')} style={[styles.tabBtn, tab === 'allocations' && styles.tabActive]}>
          <Inbox color={tab === 'allocations' ? '#fff' : Theme.text} size={14} />
          <Text style={[styles.tabTxt, tab === 'allocations' && { color: '#fff' }]}>طلباتي ({pendingAllocs.length + activeAllocs.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
      >
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} /> : tab === 'broadcasts' ? (
          activeBroadcasts.length === 0 ? <EmptyState icon={Radio} title="لا توجد بثوث حالياً" sub="ستظهر هنا عند وصول طلبات جديدة في محيط صيدليتك" /> : activeBroadcasts.map((it: any) => (
            <BroadcastCard key={it.broadcast.id} item={it} onPress={() => router.push(`/(provider)/control/pharmacy/broadcast/${it.broadcast.order_id}` as any)} />
          ))
        ) : (
          [...pendingAllocs, ...activeAllocs].length === 0 ? <EmptyState icon={Inbox} title="لا توجد طلبات" sub="ستظهر هنا بعد إستقبال طلب أو فوز ببث" /> : [...pendingAllocs, ...activeAllocs].map((a: any) => (
            <AllocationCard key={a.id} alloc={a} onPress={() => router.push(`/(provider)/control/pharmacy/allocation/${a.id}` as any)} />
          ))
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function BroadcastCard({ item, onPress }: any) {
  const bc = item.broadcast, order = item.order;
  const itemsCount = order?.items?.length || 0;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginBottom: 10 } as any}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.iconWrap, { backgroundColor: Theme.warningSoft }]}><Radio color={Theme.warning} size={20} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>طلب جديد #{(bc.order_id || '').slice(0, 6)}</Text>
              <View style={[styles.pill, { backgroundColor: Theme.warningSoft }]}>
                <Text style={[styles.pillTxt, { color: Theme.warning }]}>جولة {bc.current_round} · {bc.current_radius_km}كم</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Package color={Theme.textMuted} size={12} />
                <Text style={styles.metaTxt}>{itemsCount} صنف</Text>
              </View>
              {order?.delivery_address?.district && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <MapPin color={Theme.textMuted} size={12} />
                  <Text style={styles.metaTxt}>{order.delivery_address.district}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Clock color={Theme.textMuted} size={12} />
                <Text style={styles.metaTxt}>{timeAgo(bc.createdAt)}</Text>
              </View>
            </View>
          </View>
          <ChevronLeft color={Theme.textSubtle} size={18} />
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

function AllocationCard({ alloc, onPress }: any) {
  const itemsAvail = (alloc.items || []).filter((i: any) => i.action === 'available' || i.action === 'substitute').length;
  const total = alloc.totals?.total || 0;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginBottom: 10 } as any}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.iconWrap, { backgroundColor: Theme.primarySoft }]}><Package color={Theme.primary} size={20} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>طلب #{(alloc.order_id || '').slice(0, 6)}</Text>
              <View style={[styles.pill, { backgroundColor: Theme.primarySoft }]}>
                <Text style={[styles.pillTxt, { color: Theme.primary }]}>{PharmacyAllocationStateLabelAr[alloc.status] || alloc.status}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <Text style={styles.metaTxt}>{itemsAvail}/{(alloc.items || []).length} صنف</Text>
              <Text style={styles.metaTxt}>{total} ر.س</Text>
              <Text style={styles.metaTxt}>{timeAgo(alloc.createdAt)}</Text>
            </View>
          </View>
          <ChevronLeft color={Theme.textSubtle} size={18} />
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

function EmptyState({ icon: Icon, title, sub }: any) {
  return (
    <GlassCard style={{ padding: 30, alignItems: 'center', marginTop: 30 } as any}>
      <Icon color={Theme.textSubtle} size={32} />
      <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 12 }}>{title}</Text>
      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>{sub}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginTop: 4, marginBottom: 4 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: Theme.text, fontWeight: '900', fontSize: 13, flex: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9, fontWeight: '900' },
  metaTxt: { color: Theme.textMuted, fontSize: 10 },
});
