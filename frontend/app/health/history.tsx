import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Trash2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const TYPES = ['bp', 'glucose', 'heart_rate', 'weight', 'temperature', 'spo2'];

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<string>(params.type || 'bp');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.health.vitals(type, 100);
      setItems(r || []);
    } finally { setLoading(false); setRefreshing(false); }
  }, [type]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id: string) => {
    try { await api.health.deleteVital(id); setItems(items.filter((i) => i.id !== id)); } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
  };

  // Compute simple trend
  const numericValues = items.map((i) => parseFloat(String(i.value).split('/')[0])).filter((n) => !isNaN(n));
  const avg = numericValues.length ? Math.round(numericValues.reduce((a, b) => a + b, 0) / numericValues.length) : 0;
  const min = numericValues.length ? Math.min(...numericValues) : 0;
  const max = numericValues.length ? Math.max(...numericValues) : 0;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('health.history.title')}</Text>
        <TouchableOpacity onPress={() => router.push(`/health/add-reading?type=${type}` as any)} style={[styles.iconBtn, { backgroundColor: Theme.primarySoft }]}>
          <Text style={{ color: Theme.primary, fontWeight: '900' }}>+</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 8 }}>
        {TYPES.map((tt) => (
          <TouchableOpacity key={tt} onPress={() => setType(tt)} style={[styles.chip, type === tt && styles.chipActive]}>
            <Text style={[styles.chipTxt, type === tt && { color: Theme.primary }]}>{t(`health.vitals.${tt}.label`)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {loading ? (
          <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} />
        ) : items.length === 0 ? (
          <GlassCard style={{ padding: 24, marginTop: 12 }}><Text style={{ color: Theme.textMuted, textAlign: 'center' }}>{t('health.history.empty')}</Text></GlassCard>
        ) : (
          <>
            <GlassCard style={{ padding: 14, marginTop: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
                <View style={{ alignItems: 'center' }}><Text style={styles.statLbl}>أدنى</Text><Text style={styles.statVal}>{min}</Text></View>
                <View style={{ alignItems: 'center' }}><Text style={styles.statLbl}>متوسط</Text><Text style={[styles.statVal, { color: Theme.primary }]}>{avg}</Text></View>
                <View style={{ alignItems: 'center' }}><Text style={styles.statLbl}>أعلى</Text><Text style={styles.statVal}>{max}</Text></View>
              </View>
            </GlassCard>
            <View style={{ gap: 8, marginTop: 12 }}>
              {items.map((it) => (
                <GlassCard key={it.id} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 18 }}>{it.value} <Text style={{ color: Theme.textMuted, fontSize: 12, fontWeight: '700' }}>{it.unit}</Text></Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{new Date(it.measured_at).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })}{it.context ? ` • ${t(`health.add.context.${it.context}`)}` : ''}</Text>
                      {!!it.notes && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{it.notes}</Text>}
                    </View>
                    <TouchableOpacity onPress={() => remove(it.id)} hitSlop={8}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>
                  </View>
                </GlassCard>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
  statLbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '600' },
  statVal: { color: Theme.text, fontSize: 22, fontWeight: '900', marginTop: 4 },
});
