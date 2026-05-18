import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Radio, Package, Truck, CheckCircle2, XCircle, RotateCw, Forward, Split } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { timeAgo } from './index';

const FILTERS = ['all', 'broadcasting', 'fulfilling', 'delivering', 'completed', 'cancelled'];
const LABELS: Record<string, string> = {
  all: 'الكل', broadcasting: 'جارٍ البث', fulfilling: 'تجهيز', delivering: 'توصيل', completed: 'مكتمل', cancelled: 'ملغي'
};

function statusFromEvent(e: any): string {
  if (e.type === 'order.completed') return 'completed';
  if (e.type === 'order.cancelled') return 'cancelled';
  if (e.type === 'broadcast.sent' || e.type === 'broadcast.accepted') return 'broadcasting';
  if (e.type === 'broadcast.fallback_split') return 'fulfilling';
  if (e.type === 'allocation.updated' && /out_for_delivery/.test(e.reason_code || '')) return 'delivering';
  if (e.type === 'allocation.updated') return 'fulfilling';
  if (e.type === 'order.created') return 'created';
  return 'unknown';
}

function statusColor(s: string) {
  if (s === 'completed') return Theme.success;
  if (s === 'cancelled') return Theme.danger;
  if (s === 'delivering') return Theme.purple;
  if (s === 'fulfilling') return Theme.primary;
  if (s === 'broadcasting') return Theme.warning;
  return Theme.textSubtle;
}

export default function AdminOrders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string>('');

  const load = useCallback(async () => {
    try {
      const r = await pharmacyApi.admin.events({ entity_type: 'order', since_minutes: 1440, limit: 1000 });
      const broadcasts = await pharmacyApi.admin.events({ entity_type: 'broadcast', since_minutes: 1440, limit: 500 });
      const allocs = await pharmacyApi.admin.events({ entity_type: 'allocation', since_minutes: 1440, limit: 500 });
      const merged = [...(r || []), ...(broadcasts || []), ...(allocs || [])];
      setEvents(merged);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const orders = useMemo(() => {
    // Group by order id (from entity_id when entity_type=order, or meta.order_id for others)
    const map = new Map<string, { id: string; latest: any; events: any[] }>();
    for (const e of events) {
      const oid = e.entity_type === 'order' ? e.entity_id : e.meta?.order_id;
      if (!oid) continue;
      if (!map.has(oid)) map.set(oid, { id: oid, latest: e, events: [] });
      const r = map.get(oid)!;
      r.events.push(e);
      if (new Date(e.createdAt) > new Date(r.latest.createdAt)) r.latest = e;
    }
    let arr = Array.from(map.values()).sort((a, b) => new Date(b.latest.createdAt).getTime() - new Date(a.latest.createdAt).getTime());
    if (filter !== 'all') arr = arr.filter(o => statusFromEvent(o.latest) === filter);
    return arr;
  }, [events, filter]);

  const doAction = async (label: string, fn: () => Promise<any>) => {
    setBusy(label);
    try { await fn(); await load(); Alert.alert('تم', 'تم تنفيذ ' + label); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
    finally { setBusy(''); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>مركز الطلبات</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ paddingVertical: 6 }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTERS}
          keyExtractor={(f) => f}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 6 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setFilter(item)} style={[styles.fBtn, filter === item && styles.fActive]}>
              <Text style={[styles.fTxt, filter === item && { color: '#fff' }]}>{LABELS[item]}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={<Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد طلبات بهذا الفلتر</Text>}
          renderItem={({ item }) => {
            const status = statusFromEvent(item.latest);
            const color = statusColor(status);
            const pharmacyIds = new Set<string>();
            for (const e of item.events) if (e.pharmacy_account_id) pharmacyIds.add(e.pharmacy_account_id);
            return (
              <GlassCard style={{ padding: 12, marginBottom: 8 } as any}>
                <TouchableOpacity onPress={() => router.push(`/admin/trace/${item.id}?type=order` as any)} activeOpacity={0.85}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.statusDot, { backgroundColor: color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.oId}>طلب #{item.id.slice(0, 8)}</Text>
                      <Text style={styles.oMeta}>{LABELS[status] || status} · {pharmacyIds.size} صيدلية · آخر حدث: {item.latest.type}</Text>
                      <Text style={styles.oTime}>{timeAgo(item.latest.createdAt)}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
                {status !== 'completed' && status !== 'cancelled' && (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity disabled={!!busy} onPress={() => doAction('تقدم البث', () => pharmacyApi.admin.advanceBroadcast(item.id))} style={[styles.actBtn, { backgroundColor: Theme.warning }]}>
                      <Forward color="#fff" size={11} /><Text style={styles.actTxt}>توسيع نطاق</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={!!busy} onPress={() => doAction('إعادة التوزيع', () => pharmacyApi.admin.fallbackSplit(item.id))} style={[styles.actBtn, { backgroundColor: Theme.primary }]}>
                      <Split color="#fff" size={11} /><Text style={styles.actTxt}>إعادة توزيع</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={!!busy} onPress={() => router.push(`/admin/trace/${item.id}?type=order` as any)} style={[styles.actBtn, { backgroundColor: Theme.bgSoft }]}>
                      <RotateCw color={Theme.text} size={11} /><Text style={[styles.actTxt, { color: Theme.text }]}>تتبع</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </GlassCard>
            );
          }}
        />
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  fBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  fActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  fTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  oId: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  oMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  oTime: { color: Theme.textSubtle, fontSize: 10, marginTop: 3 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  actionsRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  actTxt: { color: '#fff', fontSize: 10, fontWeight: '900' },
});
