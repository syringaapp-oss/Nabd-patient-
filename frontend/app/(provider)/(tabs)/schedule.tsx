import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarDays, Clock } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, REQUEST_TYPE_LABEL_AR } from '@/src/api/provider';
import { typeIcon, typeColor, statusColor } from '@/src/utils/providerHelpers';

export default function Schedule() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'daily' | 'weekly'>('weekly');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await providerApi.schedule.view({ mode });
      setData(res);
    } catch (e: any) {
      console.warn('schedule load failed', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);

  const dayKeys = data?.days ? Object.keys(data.days).sort() : [];

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
      >
        <Text style={styles.title}>جدولي</Text>
        <Text style={styles.sub}>الطلبات المقبولة والمجدولة</Text>

        {/* MODE TOGGLE */}
        <View style={styles.modeRow}>
          <TouchableOpacity onPress={() => setMode('daily')} activeOpacity={0.85} style={[styles.modeBtn, mode === 'daily' && styles.modeBtnActive]}>
            <Text style={[styles.modeTxt, mode === 'daily' && styles.modeTxtActive]}>يومي</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMode('weekly')} activeOpacity={0.85} style={[styles.modeBtn, mode === 'weekly' && styles.modeBtnActive]}>
            <Text style={[styles.modeTxt, mode === 'weekly' && styles.modeTxtActive]}>أسبوعي</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={{ paddingTop: 60 }}><ActivityIndicator color={Theme.primary} size="large" /></View>
        ) : dayKeys.length === 0 ? (
          <GlassCard style={{ padding: 28, alignItems: 'center', marginTop: 24 }}>
            <CalendarDays color={Theme.textSubtle} size={32} />
            <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13, textAlign: 'center' }}>لا توجد طلبات مجدولة في هذه الفترة</Text>
            <Text style={{ color: Theme.textSubtle, marginTop: 6, fontSize: 11, textAlign: 'center' }}>بعد قبول أي طلب سيظهر هنا تلقائياً</Text>
          </GlassCard>
        ) : (
          dayKeys.map((dayKey) => <DayBlock key={dayKey} dayKey={dayKey} items={data.days[dayKey]} onPressItem={(id: string) => router.push(`/(provider)/requests/${id}` as any)} />)
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function DayBlock({ dayKey, items, onPressItem }: { dayKey: string; items: any[]; onPressItem: (id: string) => void }) {
  const date = new Date(dayKey + 'T00:00:00');
  const dayLabel = date.toLocaleDateString('ar-SA', { weekday: 'long', day: '2-digit', month: 'short' });
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={styles.dayHeader}>{dayLabel}</Text>
      {items.map((it) => {
        const TypeIcon = typeIcon(it.type);
        const tColor = typeColor(it.type);
        const sColor = statusColor(it.status);
        const t = new Date(it.scheduled_at);
        const timeStr = t.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
        return (
          <TouchableOpacity key={it.id} onPress={() => onPressItem(it.id)} activeOpacity={0.85}>
            <GlassCard style={{ padding: 14, marginTop: 8, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={styles.timeCol}>
                <Clock color={Theme.textMuted} size={12} />
                <Text style={styles.timeTxt}>{timeStr}</Text>
              </View>
              <View style={[styles.divider]} />
              <View style={[styles.typeIconWrap, { backgroundColor: tColor + '20' }]}><TypeIcon color={tColor} size={20} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.patient} numberOfLines={1}>{it.patient_name}</Text>
                <Text style={styles.summary} numberOfLines={1}>{it.summary_ar || REQUEST_TYPE_LABEL_AR[it.type]}</Text>
              </View>
              <View style={[styles.statusDot, { backgroundColor: sColor }]} />
            </GlassCard>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontSize: 24, fontWeight: '900' },
  sub: { color: Theme.textMuted, fontSize: 12, marginTop: 4 },
  modeRow: { flexDirection: 'row', backgroundColor: Theme.surface, borderRadius: 999, padding: 4, marginTop: 14, alignSelf: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  modeBtn: { paddingHorizontal: 22, paddingVertical: 8, borderRadius: 999 },
  modeBtnActive: { backgroundColor: Theme.primary },
  modeTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  modeTxtActive: { color: '#fff' },
  dayHeader: { color: Theme.text, fontSize: 14, fontWeight: '900', marginBottom: 4 },
  timeCol: { width: 50, alignItems: 'center', gap: 4 },
  timeTxt: { color: Theme.text, fontSize: 11, fontWeight: '800' },
  divider: { width: 1, height: 32, backgroundColor: Theme.borderSoft },
  typeIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  patient: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  summary: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  statusDot: { width: 10, height: 10, borderRadius: 999 },
});
