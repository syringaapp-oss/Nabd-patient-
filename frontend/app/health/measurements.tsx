import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { ArrowRight, Activity, Droplet, Heart, Weight, Thermometer, Wind, Plus, TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

const TYPES = [
  { key: 'bp', label: 'ضغط الدم', unit: 'mmHg', icon: Heart, color: Theme.danger, normal: [90, 120] },
  { key: 'glucose', label: 'السكر', unit: 'mg/dL', icon: Droplet, color: Theme.primary, normal: [70, 140] },
  { key: 'weight', label: 'الوزن', unit: 'kg', icon: Weight, color: Theme.warning, normal: [50, 90] },
  { key: 'temperature', label: 'الحرارة', unit: '°C', icon: Thermometer, color: Theme.purple, normal: [36, 37.5] },
  { key: 'spo2', label: 'الأكسجين', unit: '%', icon: Wind, color: Theme.success, normal: [95, 100] },
  { key: 'heart_rate', label: 'النبض', unit: 'bpm', icon: Activity, color: Theme.danger, normal: [60, 100] },
];

const RANGES = [{ k: 'w', label: 'أسبوع', days: 7 }, { k: 'm', label: 'شهر', days: 30 }, { k: 'y', label: 'سنة', days: 365 }];

function num(v: any): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    if (v.includes('/')) { const a = v.split('/')[0]; return parseFloat(a) || null; }
    const n = parseFloat(v); return isNaN(n) ? null : n;
  }
  return null;
}

function sparklinePath(values: { x: Date; y: number }[], w: number, h: number, padding = 6) {
  if (values.length < 2) return { points: '', circles: [] as any[], min: 0, max: 0 };
  const ys = values.map(v => v.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const xMin = values[0].x.getTime();
  const xMax = values[values.length - 1].x.getTime();
  const xSpan = xMax - xMin || 1;
  const pts: string[] = [];
  const circles: { cx: number; cy: number }[] = [];
  values.forEach((v) => {
    const x = padding + ((v.x.getTime() - xMin) / xSpan) * (w - padding * 2);
    const y = h - padding - ((v.y - min) / span) * (h - padding * 2);
    pts.push(`${x},${y}`);
    circles.push({ cx: x, cy: y });
  });
  return { points: pts.join(' '), circles, min, max };
}

export default function Measurements() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [readings, setReadings] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState<typeof RANGES[number]>(RANGES[1]);

  const load = useCallback(async () => {
    try {
      const all: Record<string, any[]> = {};
      for (const t of TYPES) {
        const r = await api.health.vitals(t.key, 200).catch(() => []);
        all[t.key] = Array.isArray(r) ? r : [];
      }
      setReadings(all);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>القياسات</Text>
        <TouchableOpacity onPress={() => router.push('/health/add-reading' as any)} style={[styles.iconBtn, { backgroundColor: Theme.primary, borderColor: Theme.primary }]}><Plus color="#fff" size={18} /></TouchableOpacity>
      </View>

      <View style={styles.rangeRow}>
        {RANGES.map((r) => (
          <TouchableOpacity key={r.k} onPress={() => setRange(r)} style={[styles.rngBtn, range.k === r.k && styles.rngActive]}>
            <Text style={[styles.rngTxt, range.k === r.k && { color: '#fff' }]}>{r.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          {TYPES.map((t) => {
            const all = readings[t.key] || [];
            const cutoff = Date.now() - range.days * 24 * 60 * 60 * 1000;
            const filtered = all.filter(r => new Date(r.measured_at).getTime() >= cutoff).sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
            const values = filtered.map(r => ({ x: new Date(r.measured_at), y: num(r.value) ?? 0 })).filter(p => p.y);
            const avg = values.length ? Math.round(values.reduce((s, p) => s + p.y, 0) / values.length * 10) / 10 : null;
            const latest = values[values.length - 1];
            const prev = values[values.length - 2];
            const trend = latest && prev ? (latest.y > prev.y ? 'up' : latest.y < prev.y ? 'down' : 'flat') : 'flat';
            const W = 280, H = 60;
            const sp = sparklinePath(values, W, H);
            return (
              <GlassCard key={t.key} style={{ padding: 14, marginBottom: 10 } as any}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.mIcon, { backgroundColor: t.color + '20' }]}>
                    <t.icon color={t.color} size={16} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mLbl}>{t.label}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                      <Text style={[styles.mVal, { color: t.color }]}>{latest ? (filtered[filtered.length - 1].value || '—') : '—'}</Text>
                      <Text style={styles.mUnit}>{t.unit}</Text>
                      {trend === 'up' && <TrendingUp color={Theme.warning} size={13} />}
                      {trend === 'down' && <TrendingDown color={Theme.success} size={13} />}
                      {trend === 'flat' && <Minus color={Theme.textMuted} size={13} />}
                    </View>
                    <Text style={styles.mSub}>{values.length} قياس · المتوسط: {avg ?? '—'}</Text>
                  </View>
                </View>
                {values.length >= 2 && (
                  <View style={{ marginTop: 12, alignItems: 'center' }}>
                    <Svg width={W} height={H}>
                      <Line x1={6} y1={H - 6} x2={W - 6} y2={H - 6} stroke={Theme.borderSoft} strokeWidth="0.5" />
                      <Polyline points={sp.points} fill="none" stroke={t.color} strokeWidth="2" />
                      {sp.circles.map((c: any, i: number) => (
                        <Circle key={i} cx={c.cx} cy={c.cy} r={i === sp.circles.length - 1 ? 3 : 2} fill={t.color} />
                      ))}
                    </Svg>
                    <Text style={styles.scaleTxt}>أدنى {sp.min} · أعلى {sp.max}</Text>
                  </View>
                )}
                {values.length === 0 && <Text style={styles.empty}>لا توجد قياسات خلال هذه الفترة</Text>}
              </GlassCard>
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
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  rangeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 6 },
  rngBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  rngActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  rngTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  mIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mLbl: { color: Theme.textMuted, fontSize: 11 },
  mVal: { fontSize: 22, fontWeight: '900' },
  mUnit: { color: Theme.textMuted, fontSize: 11 },
  mSub: { color: Theme.textSubtle, fontSize: 10, marginTop: 2 },
  scaleTxt: { color: Theme.textMuted, fontSize: 9, marginTop: 4 },
  empty: { color: Theme.textSubtle, fontSize: 11, textAlign: 'center', marginTop: 10 },
});
