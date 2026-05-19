import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, TrendingUp, Clock, CheckCircle2, XCircle, BarChart3, Activity } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

export default function ProviderAnalytics() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<any>(null);
  const [score, setScore] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, sc] = await Promise.all([
        providerApi.dashboard.stats(),
        providerApi.score.get().catch(() => null),
      ]);
      setStats(s); setScore(sc);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>;

  const totalAccepted = stats?.accepted_total || 0;
  const completed = stats?.completed_today || 0;
  const inProgress = stats?.in_progress || 0;
  const pending = stats?.pending_requests || 0;
  const revenue = stats?.today_revenue || 0;
  const total = totalAccepted + completed + pending + inProgress;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>التحليلات</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>

        {/* Big revenue card */}
        <GlassCard style={{ padding: 18 }}>
          <Text style={s.cardLbl}>إيراد اليوم</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
            <Text style={s.bigNum}>{revenue}</Text>
            <Text style={s.unit}>{stats?.currency || 'SAR'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <TrendingUp color={Theme.success} size={14} />
            <Text style={{ color: Theme.success, fontSize: 11, fontWeight: '800' }}>مرتبط بأدائك اليومي</Text>
          </View>
        </GlassCard>

        {/* Performance grid */}
        <Text style={s.section}>الأداء</Text>
        <View style={s.grid}>
          <Tile icon={Clock} color={Theme.warning} bg={Theme.warningSoft} val={pending} lbl="بانتظار" />
          <Tile icon={Activity} color={Theme.purple} bg={'rgba(139,92,246,0.12)'} val={inProgress} lbl="جارٍ تنفيذها" />
          <Tile icon={CheckCircle2} color={Theme.success} bg={Theme.successSoft} val={completed} lbl="مكتمل اليوم" />
          <Tile icon={BarChart3} color={Theme.primary} bg={Theme.primarySoft} val={totalAccepted} lbl="إجمالي مقبول" />
        </View>

        {/* Completion bar */}
        <Text style={s.section}>معدل الإنجاز</Text>
        <GlassCard style={{ padding: 16 }}>
          <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 24 }}>{completionRate}%</Text>
          <View style={s.barBg}>
            <View style={[s.barFill, { width: `${completionRate}%` }]} />
          </View>
          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{completed} / {Math.max(1, total)} طلب</Text>
        </GlassCard>

        {/* Provider score */}
        {score && (<>
          <Text style={s.section}>تقييم الجودة</Text>
          <GlassCard style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={s.row}>درجة الأداء</Text>
              <Text style={[s.row, { color: Theme.primary, fontWeight: '900' }]}>{score.composite_score?.toFixed?.(1) ?? score.composite_score ?? '-'}</Text>
            </View>
            <View style={s.barBg}>
              <View style={[s.barFill, { width: `${Math.min(100, (score.composite_score || 0))}%`, backgroundColor: Theme.accent }]} />
            </View>
            <Row k="معدل القبول" v={`${score.acceptance_rate || 0}%`} />
            <Row k="معدل الإلغاء" v={`${score.cancellation_rate || 0}%`} />
            <Row k="متوسط الاستجابة" v={`${score.avg_response_min || 0} دقيقة`} />
          </GlassCard>
        </>)}

        <View style={{ height: 30 }} />
      </ScrollView>
    </ScreenGradient>
  );
}

function Tile({ icon: Icon, color, bg, val, lbl }: any) {
  return (
    <GlassCard style={{ width: '48%', padding: 14, marginBottom: 8 }}>
      <View style={[ts.icBox, { backgroundColor: bg }]}><Icon color={color} size={18} /></View>
      <Text style={ts.val}>{val}</Text>
      <Text style={ts.lbl}>{lbl}</Text>
    </GlassCard>
  );
}
function Row({ k, v }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{k}</Text>
      <Text style={{ color: Theme.text, fontSize: 12, fontWeight: '800' }}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  cardLbl: { color: Theme.textMuted, fontSize: 12 },
  bigNum: { color: Theme.text, fontWeight: '900', fontSize: 36 },
  unit: { color: Theme.textMuted, fontSize: 14 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  barBg: { height: 10, backgroundColor: Theme.bgSoft, borderRadius: 6, marginTop: 8, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: Theme.primary },
  row: { color: Theme.text, fontSize: 13 },
});
const ts = StyleSheet.create({
  icBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  val: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 8 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
});
