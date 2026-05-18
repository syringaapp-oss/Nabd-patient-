import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Brain, Trophy, Target, MapPin, Activity, Award, Shield, Zap, Clock, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, REQUEST_TYPE_LABEL_AR } from '@/src/api/provider';

const TYPES = [
  { key: 'pharmacy', label: 'صيدلية' },
  { key: 'lab', label: 'مختبر' },
  { key: 'radiology', label: 'أشعة' },
  { key: 'doctor', label: 'استشارة' },
  { key: 'home_care', label: 'رعاية منزلية' },
];

const BREAKDOWN_KEYS: Array<{ key: string; label: string; icon: any; color: string; max: number }> = [
  { key: 'capability', label: 'توفر الخدمة', icon: Shield, color: Theme.success, max: 250 },
  { key: 'distance', label: 'المسافة', icon: MapPin, color: Theme.primary, max: 200 },
  { key: 'availability', label: 'التوفر الحالي', icon: Activity, color: Theme.purple, max: 150 },
  { key: 'reliability', label: 'الموثوقية', icon: Award, color: Theme.accent, max: 150 },
  { key: 'workload', label: 'الحمل الحالي', icon: Target, color: Theme.warning, max: 100 },
  { key: 'zone', label: 'ضمن النطاق', icon: MapPin, color: Theme.success, max: 100 },
  { key: 'priority', label: 'الأولوية', icon: Zap, color: Theme.danger, max: 50 },
  { key: 'scheduling', label: 'الجدولة', icon: Clock, color: Theme.pink, max: 50 },
];

export default function MatchingPreview() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [type, setType] = useState('pharmacy');
  const [lat, setLat] = useState('24.71');
  const [lng, setLng] = useState('46.68');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('urgent');
  const [payloadText, setPayloadText] = useState('{"items":[{"sku":"PAN500","qty":1}]}');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [adminToken, setAdminToken] = useState('');
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true); setError(null); setResult(null);
    let payload: any = {};
    try { payload = payloadText ? JSON.parse(payloadText) : {}; } catch { Alert.alert('JSON غير صالح'); setLoading(false); return; }
    const body: any = {
      type,
      patient_location: lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : undefined,
      payload,
      priority,
    };
    try {
      // If user pasted admin token, use it explicitly; otherwise rely on provider token (will get 403).
      const url = process.env.EXPO_PUBLIC_BACKEND_URL + '/api/v2/admin/matching/preview';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}) },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || `HTTP ${res.status}`);
      } else {
        setResult(data);
      }
    } catch (e: any) {
      setError(e?.message || 'request failed');
    } finally { setLoading(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>محرّك المطابقة</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 60 }}>
          {/* INPUT FORM */}
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(139,92,246,0.12)' }]}><Brain color={Theme.purple} size={20} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>معاينة ترتيب الموردين</Text>
                <Text style={styles.cardSub}>تشغيل محرّك المطابقة على طلب افتراضي</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>نوع الطلب</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {TYPES.map((t) => (
                <TouchableOpacity key={t.key} onPress={() => setType(t.key)} style={[styles.pill, type === t.key && styles.pillActive]}>
                  <Text style={[styles.pillTxt, type === t.key && { color: '#fff' }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>العرض (lat)</Text>
                <TextInput value={lat} onChangeText={setLat} keyboardType="numeric" style={styles.input} textAlign="center" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>الطول (lng)</Text>
                <TextInput value={lng} onChangeText={setLng} keyboardType="numeric" style={styles.input} textAlign="center" />
              </View>
            </View>

            <Text style={styles.fieldLabel}>الأولوية</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['normal', 'urgent'] as const).map((p) => (
                <TouchableOpacity key={p} onPress={() => setPriority(p)} style={[styles.pill, priority === p && styles.pillActive]}>
                  <Text style={[styles.pillTxt, priority === p && { color: '#fff' }]}>{p === 'urgent' ? 'عاجل' : 'عادي'}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Payload (JSON)</Text>
            <TextInput value={payloadText} onChangeText={setPayloadText} multiline numberOfLines={3} style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]} placeholderTextColor={Theme.textSubtle} />

            <Text style={styles.fieldLabel}>رمز الإدارة (Admin Token) — اختياري</Text>
            <TextInput value={adminToken} onChangeText={setAdminToken} secureTextEntry placeholder="الصق admin JWT لأدائها (غير مطلوب على بيئة اختبار)" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="left" />
            <Text style={styles.hint}>هذه الأداة تستدعي /admin/matching/preview وتتطلب صلاحية admin. إذا ما أرفقت token ستستخدم رمزك الحالي (وستحصل على 403 إذا لست admin).</Text>

            <TouchableOpacity onPress={run} disabled={loading} style={styles.runBtn} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color={'#fff'} /> : (<><Brain color={'#fff'} size={16} /><Text style={styles.runTxt}>تشغيل المطابقة</Text></>)}
            </TouchableOpacity>
          </GlassCard>

          {error && (
            <GlassCard style={{ padding: 14, marginTop: 12, backgroundColor: Theme.dangerSoft, borderColor: Theme.danger + '30', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AlertTriangle color={Theme.danger} size={18} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 12 }}>تعذر تشغيل المطابقة</Text>
                <Text style={{ color: Theme.danger, fontSize: 11, marginTop: 2 }}>{error}</Text>
              </View>
            </GlassCard>
          )}

          {result && (
            <>
              <Text style={styles.section}>النتائج: {result.candidates?.length || 0} مورد من أصل {result.total_scanned}</Text>
              {(result.candidates || []).map((c: any, idx: number) => (
                <CandidateCard key={c.provider_account_id} c={c} rank={idx + 1} isTop={idx === 0} />
              ))}
              {(!result.candidates || result.candidates.length === 0) && (
                <GlassCard style={{ padding: 24, alignItems: 'center', marginTop: 10 }}>
                  <Text style={{ color: Theme.textMuted, fontSize: 13 }}>لا يوجد مورد مؤهل</Text>
                  <Text style={{ color: Theme.textSubtle, fontSize: 11, marginTop: 4, textAlign: 'center' }}>تأكد من إضافة بندود في الكتالوج المناسب وأن حالة المورد approved</Text>
                </GlassCard>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

function CandidateCard({ c, rank, isTop }: { c: any; rank: number; isTop: boolean }) {
  return (
    <GlassCard style={{ padding: 14, marginTop: 10, borderColor: isTop ? Theme.success + '60' : Theme.borderSoft, borderWidth: isTop ? 2 : 1 } as any}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={[styles.rankCircle, { backgroundColor: isTop ? Theme.success : Theme.primary }]}>
          {isTop ? <Trophy color={'#fff'} size={16} /> : <Text style={{ color: '#fff', fontWeight: '900' }}>{rank}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.candName} numberOfLines={1}>{c.display_name || c.provider_account_id.slice(0, 8)}</Text>
          <Text style={styles.candSub}>{c.provider_type} · {c.distance_km >= 0 ? `${c.distance_km} كم` : 'لا توجد إحداثيات'} · حمل: {c.workload}</Text>
        </View>
        <View style={styles.scorePill}>
          <Text style={styles.scoreNum}>{c.total_score}</Text>
          <Text style={styles.scoreLbl}>/1000</Text>
        </View>
      </View>

      {/* BREAKDOWN BARS */}
      <View style={{ marginTop: 12 }}>
        {BREAKDOWN_KEYS.map((k) => {
          const v = c.breakdown?.[k.key] || 0;
          const pct = Math.min(100, (v / k.max) * 100);
          return (
            <View key={k.key} style={{ marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <k.icon color={k.color} size={11} />
                <Text style={styles.brKey}>{k.label}</Text>
                <Text style={styles.brVal}>{v}/{k.max}</Text>
              </View>
              <View style={styles.brTrack}><View style={[styles.brFill, { width: `${pct}%`, backgroundColor: k.color }]} /></View>
            </View>
          );
        })}
      </View>

      {/* EXPLAINABILITY */}
      <View style={styles.explain}>
        <Text style={styles.explainTitle}>لماذا تم اختيار هذا المورد؟</Text>
        <Text style={styles.explainTxt}>• {c.capability_ok ? 'يوفر الخدمة المطلوبة ✅' : 'لا يوفر الخدمة ❌'}</Text>
        <Text style={styles.explainTxt}>• حالته: {c.availability}</Text>
        <Text style={styles.explainTxt}>• الموثوقية: {c.reliability_score}/100 · معدل القبول: {(c.acceptance_rate * 100).toFixed(0)}%</Text>
        {c.in_zone && <Text style={styles.explainTxt}>• يقع ضمن نطاق التوصيل 📍</Text>}
        {c.priority_boost > 0 && <Text style={styles.explainTxt}>• علاوة أولوية عاجلة: +{c.priority_boost}</Text>}
        {c.capability_price != null && <Text style={styles.explainTxt}>• سعر متوقع: {c.capability_price} SAR</Text>}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  cardSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  fieldLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  pillActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  pillTxt: { color: Theme.text, fontSize: 11, fontWeight: '800' },
  hint: { color: Theme.textSubtle, fontSize: 10, marginTop: 6, lineHeight: 14 },
  runBtn: { marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: Theme.primary, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  runTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 6 },
  rankCircle: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  candName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  candSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  scorePill: { alignItems: 'center', backgroundColor: Theme.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  scoreNum: { color: Theme.primary, fontSize: 16, fontWeight: '900' },
  scoreLbl: { color: Theme.primary, fontSize: 9 },
  brKey: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', flex: 1 },
  brVal: { color: Theme.text, fontSize: 11, fontWeight: '800' },
  brTrack: { height: 6, backgroundColor: Theme.bgSoft, borderRadius: 999, marginTop: 4 },
  brFill: { height: 6, borderRadius: 999 },
  explain: { marginTop: 12, padding: 10, backgroundColor: Theme.bgSoft, borderRadius: 10 },
  explainTitle: { color: Theme.text, fontWeight: '900', fontSize: 11, marginBottom: 6 },
  explainTxt: { color: Theme.textMuted, fontSize: 11, marginTop: 2, lineHeight: 16 },
});
