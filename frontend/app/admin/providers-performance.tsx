import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, TrendingUp, Award, Clock, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function ProvidersPerformance() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { const r: any = await api.adminGovernance.providersPerformance(tab || undefined); setItems(r || []); } catch {}
    finally { setLoading(false); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>أداء المزودين</Text><Text style={styles.sub}>{items.length} مزود · آخر 60 يوم</Text></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 6, paddingVertical: 10 }}>
        {[['', 'الكل'], ['pharmacy', 'صيدلية'], ['lab', 'تحاليل'], ['radiology', 'أشعة'], ['doctor', 'أطباء'], ['home_care', 'تمريض']].map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setTab(k)} style={[styles.chip, tab === k && styles.chipActive]}>
            <Text style={[styles.chipTxt, tab === k && { color: '#fff' }]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : items.length === 0 ? (
          <Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد بيانات</Text>
        ) : items.map((p: any, idx: number) => {
          const color = p.score >= 80 ? Theme.success : p.score >= 60 ? Theme.warning || '#F59E0B' : Theme.danger;
          return (
            <GlassCard key={p.provider_id} style={{ padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: color }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.rank, { backgroundColor: color + '22' }]}><Text style={{ color, fontWeight: '900', fontSize: 14 }}>{idx + 1}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{p.name_ar || p.user_id?.slice(0, 8)}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{p.type} · {p.city || '—'} · {p.total_60d} طلب</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ color, fontWeight: '900', fontSize: 22 }}>{p.score}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 9 }}>درجة</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Metric color={Theme.success} icon={Award} label="إكمال" value={`${p.completion_rate}%`} />
                <Metric color={Theme.accent} icon={TrendingUp} label="قبول" value={`${p.acceptance_rate}%`} />
                <Metric color={Theme.warning || '#F59E0B'} icon={Clock} label="استجابة" value={`${p.avg_response_min}د`} />
                <Metric color={Theme.danger} icon={AlertTriangle} label="تأخر" value={`${p.delay_rate}%`} />
              </View>
            </GlassCard>
          );
        })}
      </ScrollView>
    </ScreenGradient>
  );
}

function Metric({ color, icon: Icon, label, value }: any) {
  return (
    <View style={[styles.metric, { borderTopColor: color }]}>
      <Icon color={color} size={12} />
      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12, marginTop: 2 }}>{value}</Text>
      <Text style={{ color: Theme.textMuted, fontSize: 9 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  rank: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  metric: { flex: 1, padding: 6, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, borderTopWidth: 2, alignItems: 'center' },
});
