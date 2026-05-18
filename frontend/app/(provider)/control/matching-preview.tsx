import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight, Brain, Trophy, Target, MapPin, Activity, Award,
  Shield, Zap, Clock, Info, ChevronDown, ChevronUp,
} from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, REQUEST_TYPE_LABEL_AR, REQUEST_STATUS_LABEL_AR } from '@/src/api/provider';
import { typeIcon, typeColor, statusColor, statusSoftBg, timeAgoAr } from '@/src/utils/providerHelpers';

const BREAKDOWN_KEYS: Array<{ key: string; label: string; icon: any; color: string; max: number; explain: string }> = [
  { key: 'capability', label: 'توفّر الخدمة', icon: Shield, color: Theme.success, max: 250, explain: 'هل لديك المخزون / الكتالوج المطلوب لهذا الطلب؟ (بوابة إلزامية)' },
  { key: 'distance', label: 'المسافة', icon: MapPin, color: Theme.primary, max: 200, explain: 'كلما اقتربت من موقع المريض، حصلت على نقاط أعلى (50كم = صفر).' },
  { key: 'availability', label: 'حالة التوفّر', icon: Activity, color: Theme.purple, max: 150, explain: 'الحالة الحالية: يقبل الطلبات (150) > متاح (130) > مشغول (60) > غير متاح (0).' },
  { key: 'reliability', label: 'الموثوقية', icon: Award, color: Theme.accent, max: 150, explain: 'مزيج من معدل قبولك، نسبة إكمالك، وسرعة استجابتك (Score الكلي / 100 × 150).' },
  { key: 'workload', label: 'الحمل الحالي', icon: Target, color: Theme.warning, max: 100, explain: 'كلما قلَّ عدد الطلبات النشطة لديك، زادت فرصتك (10 طلبات نشطة = صفر).' },
  { key: 'zone', label: 'ضمن نطاق التوصيل', icon: MapPin, color: Theme.success, max: 100, explain: 'هل يقع المريض داخل إحدى مناطق التوصيل التي حدّدتها؟' },
  { key: 'priority', label: 'علاوة الأولوية', icon: Zap, color: Theme.danger, max: 50, explain: 'تُمنح فقط للطلبات العاجلة وعندما تكون متاحاً.' },
  { key: 'scheduling', label: 'ملاءمة الجدول', icon: Clock, color: Theme.pink, max: 50, explain: 'هل أنت في ساعات الدوام؟ وهل لديك سعة كافية في هذه الفتحة الزمنية؟' },
];

/**
 * Provider-side Matching Intelligence — Read-only.
 * Shows WHY this provider was selected for each request, sourced from
 * the `match_breakdown` field saved by the dispatching engine on each request.
 */
export default function MatchingIntelligence() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try {
      // Fetch latest requests; we need their match_breakdown which is on the
      // unified detail view (already returned by list when present).
      const res = await providerApi.requests.list({ limit: 30 });
      const arr = (res?.items || []) as any[];
      // For each, optionally fetch detail when match_breakdown is missing.
      const enriched = await Promise.all(
        arr.map(async (r) => {
          if (r.match_breakdown) return r;
          try {
            const d = await providerApi.requests.detail(r.id);
            return { ...r, ...d };
          } catch { return r; }
        })
      );
      setItems(enriched);
    } catch (e) {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);
  const toggle = (id: string) => setExpanded((s) => ({ ...s, [id]: !s[id] }));

  // Compute summary across all requests with a breakdown
  const withBreakdown = items.filter((r) => r.match_breakdown?.candidates?.length || r.match_breakdown?.breakdown);
  const myScores = withBreakdown
    .map((r) => extractMyBreakdown(r))
    .filter((b) => b != null) as Array<Record<string, number> & { total: number }>;
  const avg = myScores.length > 0
    ? Math.round(myScores.reduce((s, b) => s + (b.total || 0), 0) / myScores.length)
    : 0;
  const top1Count = withBreakdown.filter((r) => {
    const cs = r.match_breakdown?.candidates;
    return Array.isArray(cs) && cs.length > 0 && cs[0]?.provider_account_id === r.provider_account_id;
  }).length;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>ذكاء المطابقة</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
      >
        {/* HERO INFO */}
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(139,92,246,0.12)' }]}>
              <Brain color={Theme.purple} size={22} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>لماذا تم اختيارك لهذه الطلبات؟</Text>
              <Text style={styles.heroSub}>شرح آلية محرّك المطابقة الذكي · 8 عوامل من أصل 1000 نقطة</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryVal}>{myScores.length}</Text>
              <Text style={styles.summaryLbl}>طلب بسجل قرار</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={[styles.summaryVal, { color: Theme.primary }]}>{avg}</Text>
              <Text style={styles.summaryLbl}>متوسط نقاطك</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={[styles.summaryVal, { color: Theme.success }]}>{top1Count}</Text>
              <Text style={styles.summaryLbl}>اختير الأول</Text>
            </View>
          </View>
        </GlassCard>

        {/* HOW IT WORKS */}
        <GlassCard style={{ padding: 14, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Info color={Theme.primary} size={14} />
            <Text style={styles.howTitle}>آلية المحرّك</Text>
          </View>
          <Text style={styles.howTxt}>
            كل طلب جديد يمر بمرحلة <Text style={{ fontWeight: '900' }}>Matching</Text> حيث يُحسب لك Score من 8 عوامل، ثم يقع الاختيار على الأعلى. التوزيع:
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {BREAKDOWN_KEYS.map((k) => (
              <View key={k.key} style={[styles.factorChip, { backgroundColor: k.color + '12', borderColor: k.color + '30' }]}>
                <k.icon color={k.color} size={11} />
                <Text style={[styles.factorChipTxt, { color: k.color }]}>{k.label}</Text>
                <Text style={[styles.factorChipMax, { color: k.color }]}>{k.max}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* REQUESTS LIST */}
        <Text style={styles.section}>تاريخ القرارات</Text>

        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 24 }} /> : (
          items.length === 0 ? (
            <GlassCard style={{ padding: 24, alignItems: 'center', marginTop: 6 }}>
              <Brain color={Theme.textSubtle} size={28} />
              <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد طلبات بعد</Text>
              <Text style={{ color: Theme.textSubtle, fontSize: 11, marginTop: 4, textAlign: 'center' }}>سيظهر هنا تفسير قرار المحرّك لكل طلب يتم إسناده إليك</Text>
            </GlassCard>
          ) : items.map((r) => (
            <RequestExplainCard
              key={r.id}
              req={r}
              expanded={!!expanded[r.id]}
              onToggle={() => toggle(r.id)}
            />
          ))
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function extractMyBreakdown(r: any): (Record<string, number> & { total: number }) | null {
  // Direct breakdown on request (rare)
  if (r.match_breakdown?.breakdown) {
    const b = r.match_breakdown.breakdown;
    const total = Object.values(b).reduce((s: number, v: any) => s + (typeof v === 'number' ? v : 0), 0);
    return { ...b, total };
  }
  // Look up candidate matching this provider
  const cs = r.match_breakdown?.candidates;
  if (Array.isArray(cs)) {
    const me = cs.find((c: any) => c.provider_account_id === r.provider_account_id);
    if (me?.breakdown) return { ...me.breakdown, total: me.total_score || 0 };
  }
  return null;
}

function RequestExplainCard({ req, expanded, onToggle }: { req: any; expanded: boolean; onToggle: () => void }) {
  const TypeIcon = typeIcon(req.type);
  const tColor = typeColor(req.type);
  const sColor = statusColor(req.status);
  const breakdown = extractMyBreakdown(req);
  const candidates = req.match_breakdown?.candidates as any[] | undefined;
  const myRank = candidates?.findIndex((c) => c.provider_account_id === req.provider_account_id);
  const me = (myRank != null && myRank >= 0) ? candidates![myRank] : null;

  return (
    <TouchableOpacity onPress={onToggle} activeOpacity={0.9}>
      <GlassCard style={{ padding: 14, marginTop: 8 }}>
        {/* ROW 1: identity */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.typeIconWrap, { backgroundColor: tColor + '20' }]}><TypeIcon color={tColor} size={18} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.candName} numberOfLines={1}>{req.patient?.name || '—'}</Text>
              <View style={[styles.statusPill, { backgroundColor: statusSoftBg(req.status), borderColor: sColor + '40' }]}>
                <Text style={[styles.statusPillTxt, { color: sColor }]}>{REQUEST_STATUS_LABEL_AR[req.status]}</Text>
              </View>
            </View>
            <Text style={styles.candSub} numberOfLines={1}>{req.summary_ar || REQUEST_TYPE_LABEL_AR[req.type]}</Text>
            <Text style={styles.candMeta}>{timeAgoAr(req.createdAt)} · {req.amount_total || 0} {req.currency || 'SAR'}</Text>
          </View>
          {breakdown ? (
            <View style={styles.scorePill}>
              <Text style={styles.scoreNum}>{breakdown.total || 0}</Text>
              <Text style={styles.scoreLbl}>/1000</Text>
            </View>
          ) : (
            <View style={[styles.scorePill, { backgroundColor: Theme.bgSoft }]}>
              <Text style={[styles.scoreLbl, { color: Theme.textSubtle }]}>غير متاح</Text>
            </View>
          )}
          {expanded ? <ChevronUp color={Theme.textSubtle} size={18} /> : <ChevronDown color={Theme.textSubtle} size={18} />}
        </View>

        {/* RANK BADGE */}
        {myRank != null && myRank >= 0 && (
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <View style={[styles.rankBadge, { backgroundColor: myRank === 0 ? Theme.successSoft : Theme.primarySoft }]}>
              {myRank === 0 && <Trophy color={Theme.success} size={11} />}
              <Text style={[styles.rankBadgeTxt, { color: myRank === 0 ? Theme.success : Theme.primary }]}>
                {myRank === 0 ? 'الأول من بين' : `الترتيب ${myRank + 1} من`} {candidates?.length || 1} مرشحاً
              </Text>
            </View>
            {me?.in_zone && (
              <View style={[styles.rankBadge, { backgroundColor: Theme.successSoft }]}>
                <MapPin color={Theme.success} size={11} />
                <Text style={[styles.rankBadgeTxt, { color: Theme.success }]}>ضمن نطاق التوصيل</Text>
              </View>
            )}
            {me?.distance_km != null && me.distance_km >= 0 && (
              <View style={[styles.rankBadge, { backgroundColor: Theme.primarySoft }]}>
                <MapPin color={Theme.primary} size={11} />
                <Text style={[styles.rankBadgeTxt, { color: Theme.primary }]}>{me.distance_km} كم</Text>
              </View>
            )}
          </View>
        )}

        {/* EXPANDED BREAKDOWN */}
        {expanded && breakdown && (
          <View style={{ marginTop: 14 }}>
            {BREAKDOWN_KEYS.map((k) => {
              const v = breakdown[k.key] || 0;
              const pct = Math.min(100, (v / k.max) * 100);
              return (
                <View key={k.key} style={{ marginTop: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <k.icon color={k.color} size={12} />
                    <Text style={styles.brKey}>{k.label}</Text>
                    <Text style={styles.brVal}>{v} / {k.max}</Text>
                  </View>
                  <View style={styles.brTrack}><View style={[styles.brFill, { width: `${pct}%`, backgroundColor: k.color }]} /></View>
                  <Text style={styles.brHelp}>{k.explain}</Text>
                </View>
              );
            })}

            {/* WHY MESSAGE */}
            <View style={styles.explain}>
              <Text style={styles.explainTitle}>الخلاصة</Text>
              <Text style={styles.explainTxt}>
                • {(breakdown.capability || 0) > 0 ? '✅ كتالوجك يحتوي على ما طلبه المريض' : '⚠️ لم يطابق المخزون — لكن تم إسناد الطلب لاعتبارات أخرى'}
              </Text>
              {(breakdown.distance || 0) >= 100 && <Text style={styles.explainTxt}>• 📍 موقعك قريب من المريض ({me?.distance_km ?? '—'} كم)</Text>}
              {(breakdown.availability || 0) >= 130 && <Text style={styles.explainTxt}>• 🟢 كنت متاحاً بحالة "يقبل الطلبات"</Text>}
              {(breakdown.reliability || 0) >= 100 && <Text style={styles.explainTxt}>• 🏆 موثوقيتك العالية ضاعفت فرصك</Text>}
              {(breakdown.workload || 0) >= 70 && <Text style={styles.explainTxt}>• ⚡ حملك الحالي منخفض — مزيد من السعة</Text>}
              {(breakdown.zone || 0) > 0 && <Text style={styles.explainTxt}>• 🗺️ المريض يقع داخل إحدى مناطق التوصيل لديك</Text>}
              {(breakdown.priority || 0) > 0 && <Text style={styles.explainTxt}>• 🔥 طلب عاجل — تم منحك علاوة أولوية</Text>}
              {(breakdown.scheduling || 0) >= 30 && <Text style={styles.explainTxt}>• 🕐 وقت الطلب متوافق مع جدول دوامك</Text>}
            </View>
          </View>
        )}

        {/* NO BREAKDOWN */}
        {expanded && !breakdown && (
          <View style={styles.explain}>
            <Text style={styles.explainTxt}>
              ℹ️ لا يحتوي هذا الطلب على تفصيل قرار محفوظ. ربما تم إنشاؤه قبل تفعيل محرّك المطابقة، أو تم إسناده يدوياً.
            </Text>
          </View>
        )}
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  heroSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  summaryRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  summaryBox: { flex: 1, padding: 12, backgroundColor: Theme.bgSoft, borderRadius: 12, alignItems: 'center' },
  summaryVal: { color: Theme.text, fontSize: 22, fontWeight: '900' },
  summaryLbl: { color: Theme.textMuted, fontSize: 10, marginTop: 4, textAlign: 'center' },
  howTitle: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  howTxt: { color: Theme.textMuted, fontSize: 11, marginTop: 8, lineHeight: 17 },
  factorChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  factorChipTxt: { fontSize: 10, fontWeight: '900' },
  factorChipMax: { fontSize: 9, fontWeight: '700', opacity: 0.7 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 4 },
  typeIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  candName: { color: Theme.text, fontSize: 13, fontWeight: '900', flex: 1 },
  candSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  candMeta: { color: Theme.textSubtle, fontSize: 10, marginTop: 4 },
  statusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  statusPillTxt: { fontSize: 9, fontWeight: '900' },
  scorePill: { alignItems: 'center', backgroundColor: Theme.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, minWidth: 56 },
  scoreNum: { color: Theme.primary, fontSize: 16, fontWeight: '900' },
  scoreLbl: { color: Theme.primary, fontSize: 9 },
  rankBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  rankBadgeTxt: { fontSize: 10, fontWeight: '900' },
  brKey: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', flex: 1 },
  brVal: { color: Theme.text, fontSize: 11, fontWeight: '800' },
  brTrack: { height: 7, backgroundColor: Theme.bgSoft, borderRadius: 999, marginTop: 4 },
  brFill: { height: 7, borderRadius: 999 },
  brHelp: { color: Theme.textSubtle, fontSize: 9.5, marginTop: 4, lineHeight: 14 },
  explain: { marginTop: 14, padding: 12, backgroundColor: Theme.bgSoft, borderRadius: 12 },
  explainTitle: { color: Theme.text, fontWeight: '900', fontSize: 11, marginBottom: 6 },
  explainTxt: { color: Theme.textMuted, fontSize: 11, marginTop: 3, lineHeight: 16 },
});
