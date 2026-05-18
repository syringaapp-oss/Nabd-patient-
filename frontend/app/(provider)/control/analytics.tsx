import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  ArrowRight, BarChart3, TrendingUp, CheckCircle2, XCircle, Clock,
  Activity, Award, Target, RefreshCw, Zap, AlertTriangle,
} from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

type Score = {
  total_requests: number;
  total_accepted: number;
  total_rejected: number;
  total_completed: number;
  total_cancelled: number;
  acceptance_rate: number;
  completion_rate: number;
  avg_response_seconds: number;
  avg_completion_minutes: number;
  reliability_score: number;
  last_calculated_at?: string;
};

const RING_SIZE = 180;
const RING_STROKE = 18;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

/**
 * Provider Analytics (Light) — Phase 1C
 * Visualizes the provider's reliability_score, acceptance/completion rates,
 * response time and workload from /provider/score.
 */
export default function AnalyticsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [score, setScore] = useState<Score | null>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [computing, setComputing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([
        providerApi.score.get(),
        providerApi.requests.list({ limit: 50 }),
      ]);
      setScore(s);
      setRequests(r?.items || []);
    } catch (e) {
      setScore(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);

  const recompute = async () => {
    setComputing(true);
    try {
      const s = await providerApi.score.recompute();
      setScore(s);
      Alert.alert('تم التحديث', 'تم إعادة حساب مؤشرات الأداء بناءً على آخر بياناتك');
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'فشل إعادة الحساب');
    } finally { setComputing(false); }
  };

  const reliability = score?.reliability_score || 0;
  const acceptancePct = Math.round((score?.acceptance_rate || 0) * 100);
  const completionPct = Math.round((score?.completion_rate || 0) * 100);
  const respSec = score?.avg_response_seconds || 0;
  const activeWorkload = requests.filter((r) => ['accepted', 'in_progress'].includes(r.status)).length;

  // 7-day daily count
  const trendData = computeTrend(requests, 7);

  const tierLabel = reliability >= 80 ? 'ممتاز' : reliability >= 60 ? 'جيد جداً' : reliability >= 40 ? 'جيد' : reliability >= 20 ? 'مقبول' : 'يحتاج تحسين';
  const tierColor = reliability >= 80 ? Theme.success : reliability >= 60 ? Theme.primary : reliability >= 40 ? Theme.warning : reliability >= 20 ? Theme.accent : Theme.danger;

  if (loading) {
    return (
      <ScreenGradient>
        <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View>
      </ScreenGradient>
    );
  }

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>لوحة التحليلات</Text>
        <TouchableOpacity onPress={recompute} disabled={computing} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}>
          {computing ? <ActivityIndicator color={'#fff'} size="small" /> : <RefreshCw color={'#fff'} size={16} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
      >
        {/* RELIABILITY RING */}
        <GlassCard style={{ padding: 18, alignItems: 'center' }}>
          <Text style={styles.heroLabel}>درجة الموثوقية</Text>
          <View style={{ marginTop: 12 }}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Defs>
                <LinearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={tierColor} stopOpacity="1" />
                  <Stop offset="1" stopColor={tierColor} stopOpacity="0.6" />
                </LinearGradient>
              </Defs>
              <G rotation="-90" origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={Theme.bgSoft}
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke="url(#grad)"
                  strokeWidth={RING_STROKE}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${RING_CIRC}`}
                  strokeDashoffset={RING_CIRC * (1 - reliability / 100)}
                />
              </G>
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={[styles.ringValue, { color: tierColor }]}>{reliability}</Text>
              <Text style={styles.ringMax}>/ 100</Text>
              <View style={[styles.tierPill, { backgroundColor: tierColor + '15', borderColor: tierColor + '40' }]}>
                <Award color={tierColor} size={11} />
                <Text style={[styles.tierTxt, { color: tierColor }]}>{tierLabel}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.heroFormula}>
            50% قبول · 30% إكمال · 20% سرعة استجابة
          </Text>
          {score?.last_calculated_at && (
            <Text style={styles.heroTs}>آخر حساب: {new Date(score.last_calculated_at).toLocaleString('ar-SA')}</Text>
          )}
        </GlassCard>

        {/* KPI GRID */}
        <View style={styles.grid}>
          <KpiCard
            icon={CheckCircle2}
            color={Theme.success}
            bg={Theme.successSoft}
            label="معدل القبول"
            value={`${acceptancePct}%`}
            sub={`${score?.total_accepted || 0} من أصل ${(score?.total_accepted || 0) + (score?.total_rejected || 0)} قرار`}
          />
          <KpiCard
            icon={Target}
            color={Theme.primary}
            bg={Theme.primarySoft}
            label="معدل الإكمال"
            value={`${completionPct}%`}
            sub={`${score?.total_completed || 0} طلب مكتمل`}
          />
          <KpiCard
            icon={Clock}
            color={Theme.warning}
            bg={Theme.warningSoft}
            label="متوسط الاستجابة"
            value={fmtSeconds(respSec)}
            sub={respSec === 0 ? 'لا توجد بيانات' : respSec < 30 ? 'استجابة سريعة 🚀' : respSec < 120 ? 'استجابة جيدة' : 'يمكن تحسينها'}
          />
          <KpiCard
            icon={Activity}
            color={Theme.purple}
            bg={'rgba(139,92,246,0.12)'}
            label="الحمل الحالي"
            value={String(activeWorkload)}
            sub={`${activeWorkload === 0 ? 'لا توجد طلبات نشطة' : 'طلب قيد المعالجة الآن'}`}
          />
        </View>

        {/* COUNTERS ROW */}
        <GlassCard style={{ padding: 14, marginTop: 12 }}>
          <Text style={styles.sectionTitle}>الإحصاءات الإجمالية</Text>
          <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
            <CounterBox icon={BarChart3} color={Theme.primary} label="الإجمالي" value={score?.total_requests || 0} />
            <CounterBox icon={CheckCircle2} color={Theme.success} label="مقبول" value={score?.total_accepted || 0} />
            <CounterBox icon={XCircle} color={Theme.danger} label="مرفوض" value={score?.total_rejected || 0} />
            <CounterBox icon={Zap} color={Theme.accent} label="مكتمل" value={score?.total_completed || 0} />
          </View>
        </GlassCard>

        {/* TREND CHART */}
        <GlassCard style={{ padding: 14, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TrendingUp color={Theme.primary} size={16} />
            <Text style={styles.sectionTitle}>نشاط آخر 7 أيام</Text>
          </View>
          <TrendBars data={trendData} />
          <Text style={styles.trendHint}>عدد الطلبات اليومية · المُسند إليك</Text>
        </GlassCard>

        {/* INSIGHTS */}
        <Text style={styles.section}>توصيات</Text>
        {generateInsights(score, activeWorkload).map((ins, i) => (
          <GlassCard key={i} style={{ padding: 12, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.insightIcon, { backgroundColor: ins.color + '15' }]}>
              <ins.icon color={ins.color} size={16} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.insightTitle}>{ins.title}</Text>
              <Text style={styles.insightTxt}>{ins.body}</Text>
            </View>
          </GlassCard>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}

function KpiCard({ icon: Icon, color, bg, label, value, sub }: any) {
  return (
    <GlassCard style={{ width: '48%', padding: 14, marginBottom: 8 } as any}>
      <View style={[styles.kpiIcon, { backgroundColor: bg }]}><Icon color={color} size={18} /></View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.kpiSub} numberOfLines={2}>{sub}</Text>
    </GlassCard>
  );
}

function CounterBox({ icon: Icon, color, label, value }: any) {
  return (
    <View style={{ flex: 1, alignItems: 'center', padding: 8, backgroundColor: Theme.bgSoft, borderRadius: 10 }}>
      <Icon color={color} size={16} />
      <Text style={[styles.counterVal, { color }]}>{value}</Text>
      <Text style={styles.counterLbl} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function TrendBars({ data }: { data: Array<{ label: string; count: number }> }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 100, marginTop: 14 }}>
      {data.map((d, i) => {
        const h = (d.count / max) * 80;
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.barCount}>{d.count > 0 ? d.count : ''}</Text>
            <View style={{ width: '100%', height: h + 6, backgroundColor: Theme.primary, borderRadius: 6, marginTop: 4, opacity: d.count > 0 ? 1 : 0.2 }} />
            <Text style={styles.barLabel}>{d.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ============================================================================
//  HELPERS
// ============================================================================
function fmtSeconds(s: number): string {
  if (!s || s === 0) return '—';
  if (s < 60) return `${s}ث`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}د ${rem}ث`;
}

function computeTrend(items: any[], days: number) {
  const now = new Date();
  const buckets: Array<{ label: string; count: number; date: Date }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    buckets.push({ label: ['أحد', 'إثن', 'ثل', 'أرب', 'خم', 'جم', 'سب'][d.getDay()], count: 0, date: d });
  }
  for (const r of items) {
    const t = new Date(r.createdAt).getTime();
    for (const b of buckets) {
      const start = b.date.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      if (t >= start && t < end) { b.count++; break; }
    }
  }
  return buckets.map((b) => ({ label: b.label, count: b.count }));
}

function generateInsights(score: Score | null, workload: number) {
  const out: Array<{ icon: any; color: string; title: string; body: string }> = [];
  if (!score) return out;
  if ((score.reliability_score || 0) < 40) {
    out.push({ icon: AlertTriangle, color: Theme.warning, title: 'الموثوقية منخفضة', body: 'حسّن من سرعة استجابتك ومعدل قبولك لتحسين فرص اختيارك من قبل المحرّك.' });
  }
  if ((score.acceptance_rate || 0) < 0.5 && (score.total_requests || 0) >= 3) {
    out.push({ icon: XCircle, color: Theme.danger, title: 'معدل القبول منخفض', body: 'تأكد من تحديث كتالوج الخدمات لتلائم نوع الطلبات الواردة.' });
  }
  if ((score.avg_response_seconds || 0) > 180) {
    out.push({ icon: Clock, color: Theme.warning, title: 'وقت الاستجابة طويل', body: 'حاول الرد على الطلبات الجديدة خلال أقل من دقيقتين لزيادة موثوقيتك.' });
  }
  if (workload >= 8) {
    out.push({ icon: Activity, color: Theme.purple, title: 'حمل عمل مرتفع', body: 'لديك طلبات نشطة كثيرة — أكمل بعضها قبل قبول طلبات جديدة.' });
  }
  if ((score.completion_rate || 0) >= 0.9 && (score.total_completed || 0) >= 5) {
    out.push({ icon: Award, color: Theme.success, title: 'أداء ممتاز', body: 'معدّل إكمال يفوق 90%! استمر على هذا المستوى للوصول إلى Top Tier.' });
  }
  if (out.length === 0) {
    out.push({ icon: TrendingUp, color: Theme.primary, title: 'أداء متوازن', body: 'مؤشراتك في المعدل المقبول. تابع تحديث كتالوجك ومناطقك لتحسين النتائج.' });
  }
  return out;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  heroLabel: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
  heroFormula: { color: Theme.textSubtle, fontSize: 10, marginTop: 14, textAlign: 'center' },
  heroTs: { color: Theme.textSubtle, fontSize: 9, marginTop: 6 },
  ringCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringValue: { fontSize: 48, fontWeight: '900' },
  ringMax: { color: Theme.textMuted, fontSize: 12, marginTop: -6 },
  tierPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, marginTop: 8 },
  tierTxt: { fontSize: 11, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 14 },
  kpiIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiValue: { color: Theme.text, fontSize: 22, fontWeight: '900', marginTop: 10 },
  kpiLabel: { color: Theme.text, fontSize: 11, fontWeight: '900', marginTop: 4 },
  kpiSub: { color: Theme.textMuted, fontSize: 10, marginTop: 4, lineHeight: 14 },
  sectionTitle: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  counterVal: { fontSize: 18, fontWeight: '900', marginTop: 4 },
  counterLbl: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  barCount: { color: Theme.text, fontSize: 10, fontWeight: '800', height: 12 },
  barLabel: { color: Theme.textSubtle, fontSize: 10, marginTop: 4 },
  trendHint: { color: Theme.textSubtle, fontSize: 10, textAlign: 'center', marginTop: 8 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 2 },
  insightIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  insightTitle: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  insightTxt: { color: Theme.textMuted, fontSize: 11, marginTop: 4, lineHeight: 16 },
});
