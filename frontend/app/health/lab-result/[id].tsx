import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform, Image, Share, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, AlertOctagon, CheckCircle2, Share2, FileText, Activity } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const FLAG_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  normal: { label: 'طبيعي', color: Theme.success, bg: Theme.successSoft },
  low: { label: 'منخفض', color: '#F59E0B', bg: '#FEF3C7' },
  high: { label: 'مرتفع', color: '#F59E0B', bg: '#FEF3C7' },
  critical: { label: 'حرج', color: Theme.danger, bg: Theme.dangerSoft || '#FEE2E2' },
};

export default function LabResultViewer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { (async () => { try { setR(await api.labResults.one(String(id))); } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); } finally { setLoading(false); } })(); }, [id]);

  const share = async () => {
    if (!r) return;
    const txt = `نتيجة تحليل/أشعة من تطبيق نبض\n${r.service_name_ar}\nرقم المتابعة: ${r.tracking_id}\nتاريخ: ${new Date(r.reported_at || r.createdAt).toLocaleDateString('ar-SA')}`;
    try {
      if (Platform.OS === 'web') {
        // @ts-ignore
        if (navigator.share) await navigator.share({ title: 'نتيجة فحص نبض', text: txt });
        else { /* @ts-ignore */ await navigator.clipboard.writeText(txt); Alert.alert('تم نسخ التفاصيل'); }
      } else { await Share.share({ title: 'نتيجة فحص نبض', message: txt }); }
    } catch {}
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!r) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>غير موجود</Text></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تفاصيل النتيجة</Text>
        <TouchableOpacity onPress={share} style={styles.iconBtn} hitSlop={8}><Share2 color={Theme.primary} size={18} /></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        {/* HEADER */}
        <GlassCard style={{ padding: 16 }}>
          {r.critical && (
            <View style={styles.critical}>
              <AlertOctagon color={Theme.danger} size={18} />
              <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 13 }}>نتيجة حرجة — يُنصح بمراجعة الطبيب فوراً</Text>
            </View>
          )}
          <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 18 }}>{r.service_name_ar}</Text>
          {!!r.service_name_en && <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{r.service_name_en}</Text>}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
            <Tag label={`#${r.tracking_id}`} />
            <Tag label={r.type} />
            <Tag label={new Date(r.reported_at || r.createdAt).toLocaleDateString('ar-SA')} />
          </View>
          {!!r.reported_by_name && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 8 }}>الجهة المعتمدة: {r.reported_by_name}</Text>}
        </GlassCard>

        {/* STRUCTURED ENTRIES */}
        {!!r.entries?.length && (
          <>
            <Text style={styles.section}>القيم</Text>
            <View style={{ gap: 8 }}>
              {r.entries.map((e: any, i: number) => {
                const flagInfo = FLAG_LABEL[e.flag] || FLAG_LABEL.normal;
                return (
                  <GlassCard key={i} style={{ padding: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{e.name_ar || e.name_en}</Text>
                        {(e.ref_low !== undefined || e.ref_high !== undefined) && (
                          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>الطبيعي: {e.ref_low ?? '—'} – {e.ref_high ?? '—'} {e.unit}</Text>
                        )}
                        {!!e.notes && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{e.notes}</Text>}
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ color: flagInfo.color, fontWeight: '900', fontSize: 18 }}>{e.value}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{e.unit}</Text>
                        <View style={[styles.pill, { backgroundColor: flagInfo.bg }]}><Text style={{ color: flagInfo.color, fontSize: 10, fontWeight: '900' }}>{flagInfo.label}</Text></View>
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          </>
        )}

        {/* RADIOLOGY */}
        {r.type === 'RADIOLOGY' && (
          <>
            <Text style={styles.section}>التقرير</Text>
            <GlassCard style={{ padding: 14 }}>
              {!!r.findings && (<><Text style={styles.lbl}>الملاحظات</Text><Text style={styles.body}>{r.findings}</Text></>)}
              {!!r.impression && (<><Text style={styles.lbl}>الانطباع</Text><Text style={styles.body}>{r.impression}</Text></>)}
              {!!r.recommendations && (<><Text style={styles.lbl}>التوصيات</Text><Text style={styles.body}>{r.recommendations}</Text></>)}
            </GlassCard>
          </>
        )}

        {/* ATTACHMENTS (PDF/IMAGE) */}
        {!!r.attachments?.length && (
          <>
            <Text style={styles.section}>المرفقات</Text>
            <View style={{ gap: 8 }}>
              {r.attachments.map((a: any, i: number) => (
                <GlassCard key={i} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {a.mime?.startsWith('image/') ? (
                    <Image source={{ uri: `data:${a.mime};base64,${a.base64}` }} style={{ width: 56, height: 56, borderRadius: 10 }} />
                  ) : (
                    <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><FileText color={Theme.primary} size={22} /></View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{a.name || 'مرفق'}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{a.mime || 'document'}</Text>
                  </View>
                </GlassCard>
              ))}
            </View>
          </>
        )}

        {!!r.notes && (
          <>
            <Text style={styles.section}>ملاحظات إضافية</Text>
            <GlassCard style={{ padding: 14 }}><Text style={{ color: Theme.text, fontSize: 13, lineHeight: 20 }}>{r.notes}</Text></GlassCard>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function Tag({ label }: { label: string }) { return <View style={styles.tag}><Text style={styles.tagTxt}>{label}</Text></View>; }

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  critical: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginBottom: 12, backgroundColor: Theme.dangerSoft || '#FEE2E2', borderRadius: 10, borderWidth: 1, borderColor: Theme.danger },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 20, marginBottom: 8 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: Theme.bgSoft },
  tagTxt: { color: Theme.textMuted, fontSize: 10, fontWeight: '700' },
  pill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, marginTop: 4 },
  icBox: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '800', marginTop: 8, marginBottom: 2 },
  body: { color: Theme.text, fontSize: 13, lineHeight: 20 },
});
