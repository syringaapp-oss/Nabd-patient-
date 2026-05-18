import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, ListTree } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { timeAgo, typeColor } from '../index';
import { eventToDeliveryLabel } from '@/src/utils/delivery';

export default function AdminTrace() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await pharmacyApi.admin.trace(type || 'order', id);
      setEvents(Array.isArray(r) ? r : []);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id, type]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  // Sort chronological (oldest first)
  const chrono = [...events].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>تتبع #{(id || '').slice(0, 8)}</Text>
        <View style={{ width: 40 }} />
      </View>
      <Text style={styles.sub}>{type || 'order'} · {chrono.length} حدث</Text>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          {chrono.length === 0 ? (
            <Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد أحداث لهذا الكيان</Text>
          ) : chrono.map((e: any, idx: number) => {
            const color = typeColor(e.type);
            const last = idx === chrono.length - 1;
            return (
              <View key={e.id || idx} style={styles.row}>
                <View style={styles.dotCol}>
                  <View style={[styles.dot, { backgroundColor: color }]}><ListTree color="#fff" size={10} /></View>
                  {!last && <View style={styles.line} />}
                </View>
                <View style={{ flex: 1, paddingBottom: 12 }}>
                  <GlassCard style={{ padding: 10 } as any}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      <Text style={[styles.evType, { color }]}>{e.type}</Text>
                      <Text style={styles.evRole}>· {e.actor_role || 'system'}</Text>
                      {eventToDeliveryLabel(e.type, e.reason_code) && (
                        <View style={styles.delBadge}>
                          <Text style={styles.delBadgeTxt}>🚚 {eventToDeliveryLabel(e.type, e.reason_code)}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.evTime}>{new Date(e.createdAt).toLocaleString('ar')} · {timeAgo(e.createdAt)}</Text>
                    {e.reason_code && <Text style={styles.evReason}>سبب: {e.reason_code}</Text>}
                    {e.actor_account_id && <Text style={styles.evMeta}>الفاعل: {e.actor_account_id.slice(0, 12)}…</Text>}
                    {e.before && <Text style={styles.evCode}>before: {JSON.stringify(e.before)}</Text>}
                    {e.after && <Text style={styles.evCode}>after:  {JSON.stringify(e.after)}</Text>}
                    {e.meta && <Text style={styles.evCode}>meta:   {JSON.stringify(e.meta).slice(0, 200)}</Text>}
                  </GlassCard>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 17 },
  sub: { color: Theme.textMuted, fontSize: 11, textAlign: 'center', marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10 },
  dotCol: { alignItems: 'center', width: 24 },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, backgroundColor: Theme.borderSoft, marginTop: 2 },
  evType: { fontWeight: '900', fontSize: 12 },
  evRole: { color: Theme.textSubtle, fontSize: 10 },
  delBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: Theme.purple + '20' },
  delBadgeTxt: { color: Theme.purple, fontSize: 9, fontWeight: '900' },
  evTime: { color: Theme.textMuted, fontSize: 10, marginTop: 3 },
  evReason: { color: Theme.warning, fontSize: 11, marginTop: 3, fontWeight: '700' },
  evMeta: { color: Theme.textSubtle, fontSize: 10, marginTop: 2 },
  evCode: { color: Theme.textMuted, fontSize: 9, fontFamily: 'monospace', marginTop: 3 },
});
