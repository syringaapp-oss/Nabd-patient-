import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, ListTree, Filter, X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { timeAgo, typeColor } from './index';

const TYPES = ['', 'delivery', 'order.created', 'order.completed', 'order.cancelled', 'broadcast.sent', 'broadcast.accepted', 'broadcast.fallback_split', 'allocation.created', 'allocation.updated', 'allocation.cancelled', 'substitute.proposed', 'substitute.accepted', 'substitute.rejected'];

const TYPE_LABELS: Record<string, string> = {
  '': 'الكل',
  'delivery': 'التوصيل فقط',
};

const DELIVERY_TYPES = new Set(['allocation.created', 'allocation.updated', 'allocation.cancelled', 'order.completed']);

export default function AdminEvents() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [filterId, setFilterId] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const isDelivery = filterType === 'delivery';
      const r = await pharmacyApi.admin.events({
        type: isDelivery ? undefined : (filterType || undefined),
        entity_type: filterEntity || undefined,
        entity_id: filterId.trim() || undefined,
        since_minutes: 1440, limit: 500,
      });
      let arr: any[] = Array.isArray(r) ? r : [];
      if (isDelivery) arr = arr.filter(e => DELIVERY_TYPES.has(e.type));
      setEvents(arr);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, [filterType, filterEntity, filterId]);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تدفق الأحداث</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.filters}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={TYPES}
          keyExtractor={(t) => t || 'all'}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 6 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setFilterType(item)} style={[styles.fBtn, filterType === item && styles.fActive]}>
              <Text style={[styles.fTxt, filterType === item && { color: '#fff' }]}>{TYPE_LABELS[item] !== undefined ? TYPE_LABELS[item] : item}</Text>
            </TouchableOpacity>
          )}
        />
        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 12, marginTop: 6 }}>
          <TextInput value={filterId} onChangeText={setFilterId} placeholder="فلتر بـ entity_id" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
          {(filterType || filterId) ? (
            <TouchableOpacity onPress={() => { setFilterType(''); setFilterId(''); setFilterEntity(''); }} style={styles.clearBtn}><X color={Theme.danger} size={14} /></TouchableOpacity>
          ) : null}
        </View>
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.id || `${e.type}_${e.createdAt}`}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={<Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد أحداث</Text>}
          renderItem={({ item }) => {
            const color = typeColor(item.type);
            const exp = expandedId === item.id;
            return (
              <TouchableOpacity onPress={() => setExpandedId(exp ? null : item.id)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 10, marginBottom: 6 } as any}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.evDot, { backgroundColor: color + '20' }]}>
                      <ListTree color={color} size={12} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.evType, { color }]}>{item.type}</Text>
                        <Text style={styles.evRole}>· {item.actor_role || 'system'}</Text>
                      </View>
                      <Text style={styles.evMeta} numberOfLines={1}>
                        {item.entity_type} #{(item.entity_id || '').slice(0, 8)} · {timeAgo(item.createdAt)}
                        {item.reason_code ? ` · ${item.reason_code}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => router.push(`/admin/trace/${item.entity_id}?type=${item.entity_type}` as any)}>
                      <Filter color={Theme.primary} size={14} />
                    </TouchableOpacity>
                  </View>
                  {exp && (
                    <View style={styles.expBox}>
                      {item.before && <Text style={styles.expLbl}>BEFORE: {JSON.stringify(item.before).slice(0, 200)}</Text>}
                      {item.after && <Text style={styles.expLbl}>AFTER:  {JSON.stringify(item.after).slice(0, 200)}</Text>}
                      {item.meta && <Text style={styles.expLbl}>META:   {JSON.stringify(item.meta).slice(0, 300)}</Text>}
                      {item.actor_account_id && <Text style={styles.expLbl}>ACTOR:  {item.actor_account_id.slice(0, 12)}…</Text>}
                    </View>
                  )}
                </GlassCard>
              </TouchableOpacity>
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
  filters: { paddingVertical: 6 },
  fBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  fActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  fTxt: { color: Theme.text, fontSize: 10, fontWeight: '900' },
  input: { flex: 1, backgroundColor: Theme.bgSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, color: Theme.text, fontSize: 12, borderWidth: 1, borderColor: Theme.borderSoft },
  clearBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.dangerSoft },
  evDot: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  evType: { fontWeight: '900', fontSize: 12 },
  evRole: { color: Theme.textSubtle, fontSize: 10 },
  evMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  expBox: { marginTop: 8, padding: 8, backgroundColor: Theme.bgSoft, borderRadius: 8, gap: 3 },
  expLbl: { color: Theme.textMuted, fontSize: 10, fontFamily: 'monospace' },
});
