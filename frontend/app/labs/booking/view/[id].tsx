import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Share, Platform, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, FlaskConical, FileText, Calendar, MapPin, CheckCircle2, XCircle, Clock, Share2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { formatDateTime } from '@/src/utils/calendar';

const STAGES = [
  { key: 'CREATED', label: 'تم إنشاء الحجز' },
  { key: 'CONFIRMED', label: 'تم التأكيد' },
  { key: 'SAMPLE_COLLECTED', label: 'تم أخذ العينة' },
  { key: 'PROCESSING', label: 'قيد الفحص' },
  { key: 'IN_LAB', label: 'داخل المختبر' },
  { key: 'RESULT_READY', label: 'النتيجة جاهزة' },
  { key: 'REPORTED', label: 'تم نشر التقرير' },
];

export default function LabsBookingView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [b, setB] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const load = async () => { try { setB(await api.labs.booking(String(id))); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } finally { setLoading(false); } };
  useEffect(() => { load(); }, [id]);

  const onCancel = () => {
    Alert.alert('إلغاء الحجز', 'هل ترغب بإلغاء الحجز؟', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'تأكيد', style: 'destructive', onPress: async () => { setCancelling(true); try { await api.labs.cancel(String(id)); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } finally { setCancelling(false); } } },
    ]);
  };

  const share = async () => {
    if (!b) return;
    const txt = `حجز تحاليل من نبض\n${b.items?.[0]?.name_ar || ''}\nرقم المتابعة: ${b.tracking_id || ''}\nالموعد: ${formatDateTime(b.scheduled_at)}`;
    try {
      if (Platform.OS === 'web') {
        // @ts-ignore
        if (navigator.share) await navigator.share({ title: 'حجز تحاليل', text: txt });
        // @ts-ignore
        else { await navigator.clipboard.writeText(txt); Alert.alert('تم نسخ التفاصيل'); }
      } else { await Share.share({ title: 'حجز تحاليل', message: txt }); }
    } catch {}
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!b) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>غير موجود</Text></View></ScreenGradient>;

  const isCancelled = b.state === 'CANCELLED';
  const currentIdx = STAGES.findIndex((s) => s.key === b.state);
  const lastReport = b.reports?.[b.reports.length - 1];

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تفاصيل حجز التحاليل</Text>
        <TouchableOpacity onPress={share} style={styles.iconBtn} hitSlop={8}><Share2 color={Theme.primary} size={18} /></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 80 }}>
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={styles.icBox}><FlaskConical color={Theme.primary} size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>{b.items?.[0]?.name_ar} {(b.items?.length || 0) > 1 ? `+${b.items.length - 1}` : ''}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>#{b.tracking_id}</Text>
            </View>
            <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 16 }}>{b.total} ر.س</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Calendar color={Theme.textMuted} size={13} /><Text style={{ color: Theme.textMuted, fontSize: 11 }}>{formatDateTime(b.scheduled_at)}</Text></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><MapPin color={Theme.textMuted} size={13} /><Text style={{ color: Theme.textMuted, fontSize: 11 }}>{b.location_type === 'home' ? 'زيارة منزلية' : 'في المختبر'}</Text></View>
          </View>
        </GlassCard>

        <Text style={styles.section}>حالة الحجز</Text>
        <GlassCard style={{ padding: 14 }}>
          {isCancelled ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, backgroundColor: Theme.dangerSoft || '#FEE2E2', borderRadius: 10 }}>
              <XCircle color={Theme.danger} size={18} />
              <Text style={{ color: Theme.danger, fontWeight: '800', fontSize: 13 }}>تم إلغاء هذا الحجز</Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {STAGES.map((s, i) => {
                const done = i <= currentIdx;
                const active = i === currentIdx;
                return (
                  <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.dot, done && { backgroundColor: Theme.primary }, active && { borderColor: Theme.primary, borderWidth: 3 }]}>
                      {done ? <CheckCircle2 color="#fff" size={14} /> : <Clock color={Theme.textMuted} size={12} />}
                    </View>
                    <Text style={{ color: done ? Theme.text : Theme.textMuted, fontWeight: active ? '900' : '700', fontSize: 13 }}>{s.label}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </GlassCard>

        {!!(b.reports?.length) && (
          <>
            <Text style={styles.section}>التقارير الطبية المنشورة ({b.reports.length})</Text>
            {b.reports.map((r: any, i: number) => (
              <TouchableOpacity key={r.id || r.result_id || i} activeOpacity={0.85} onPress={() => {
                if (r.result_id) { router.push(`/health/results/${r.result_id}` as any); return; }
                if (r.base64) {
                  if (Platform.OS === 'web') {
                    const w = (globalThis as any).window;
                    if (w) w.open(`data:${r.mime || 'application/pdf'};base64,${r.base64}`, '_blank');
                  } else {
                    Alert.alert(r.name || 'التقرير', 'تم استلام التقرير من المختبر. سيتم فتحه عبر النظام.');
                  }
                  return;
                }
                if (r.url) {
                  if (Platform.OS === 'web') (globalThis as any).window?.open(r.url, '_blank');
                  return;
                }
              }}>
                <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <View style={[styles.icBox, { backgroundColor: Theme.successSoft }]}><FileText color={Theme.success} size={22} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{r.name || `تقرير المختبر #${i + 1}`}</Text>
                    {!!r.notes && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{r.notes}</Text>}
                    {!!r.uploaded_at && <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 2 }}>{formatDateTime(r.uploaded_at)}</Text>}
                  </View>
                  <Text style={{ color: Theme.primary, fontWeight: '900' }}>›</Text>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </>
        )}

        {!!(b.state_history?.length) && (
          <>
            <Text style={styles.section}>سجل التغييرات</Text>
            <GlassCard style={{ padding: 10 }}>
              {b.state_history.map((h: any, i: number) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: i < b.state_history.length - 1 ? 1 : 0, borderColor: Theme.borderSoft }}>
                  <Text style={{ color: Theme.text, fontSize: 12, fontWeight: '700' }}>{h.from ? `${h.from} ← ` : ''}{h.to}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{formatDateTime(h.at)}</Text>
                </View>
              ))}
            </GlassCard>
          </>
        )}

        {!isCancelled && b.state !== 'REPORTED' && (
          <View style={{ marginTop: 24 }}><PrimaryButton title={cancelling ? 'جاري الإلغاء...' : 'إلغاء الحجز'} variant="danger" onPress={onCancel} disabled={cancelling} /></View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 20, marginBottom: 8 },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
});
