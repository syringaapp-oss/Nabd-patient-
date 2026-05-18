import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Share, Platform, Alert, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, FileText, Share2, Download, AlertOctagon, Calendar, User, ExternalLink } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { formatDateTime } from '@/src/utils/calendar';

const TYPE_LABELS: Record<string, string> = {
  clinic_note: 'تقرير عيادة',
  discharge_summary: 'تقرير خروج',
  surgery_report: 'تقرير جراحة',
  consultation_note: 'تقرير استشارة',
  second_opinion: 'رأي طبي ثاني',
  medical_certificate: 'شهادة طبية',
  referral: 'تحويل طبي',
  other: 'تقرير أخر',
};

export default function MedicalReportDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [r, setR] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { (async () => { try { setR(await api.medicalReports.one(String(id))); } catch (e: any) { Alert.alert('خطأ', e?.message || ''); } finally { setLoading(false); } })(); }, [id]);

  const share = async () => {
    if (!r) return;
    const txt = `تقرير طبي — تطبيق نبض\n${r.title_ar}\nرقم المتابعة: ${r.tracking_id}\nالتاريخ: ${formatDateTime(r.issued_at || r.createdAt)}`;
    try {
      if (Platform.OS === 'web') {
        // @ts-ignore
        if (navigator.share) await navigator.share({ title: 'تقرير طبي', text: txt });
        // @ts-ignore
        else { await navigator.clipboard.writeText(txt); Alert.alert('تم نسخ التفاصيل'); }
      } else { await Share.share({ title: 'تقرير طبي', message: txt }); }
    } catch {}
  };

  const downloadFirstPdf = async () => {
    const pdf = (r?.attachments || []).find((a: any) => a.mime?.includes('pdf'));
    if (!pdf?.base64) { Alert.alert('لا توجد مرفقات PDF'); return; }
    if (Platform.OS === 'web') {
      // @ts-ignore
      const a = document.createElement('a'); a.href = `data:${pdf.mime};base64,${pdf.base64}`; a.download = pdf.name || 'report.pdf'; a.click();
    } else {
      Linking.openURL(`data:${pdf.mime};base64,${pdf.base64}`).catch(() => Alert.alert('تعذر فتح الملف'));
    }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!r) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>غير موجود</Text></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تقرير طبي</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity onPress={downloadFirstPdf} style={styles.iconBtn} hitSlop={8}><Download color={Theme.primary} size={18} /></TouchableOpacity>
          <TouchableOpacity onPress={share} style={styles.iconBtn} hitSlop={8}><Share2 color={Theme.primary} size={18} /></TouchableOpacity>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        <GlassCard style={{ padding: 16 }}>
          {r.critical && (
            <View style={styles.critical}>
              <AlertOctagon color={Theme.danger} size={18} />
              <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 13, flex: 1 }}>تقرير حرج — يُنصح بالمراجعة العاجلة</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={styles.icBox}><FileText color={Theme.primary} size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 17 }}>{r.title_ar}</Text>
              <Text style={{ color: Theme.primary, fontSize: 11, fontWeight: '800', marginTop: 4 }}>{TYPE_LABELS[r.report_type] || r.report_type}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
            <View style={styles.metaItem}><Calendar color={Theme.textMuted} size={12} /><Text style={styles.metaTxt}>{formatDateTime(r.issued_at || r.createdAt)}</Text></View>
            {!!r.doctor_name && <View style={styles.metaItem}><User color={Theme.textMuted} size={12} /><Text style={styles.metaTxt}>د. {r.doctor_name}</Text></View>}
            <View style={styles.metaItem}><Text style={styles.metaTxt}>#{r.tracking_id}</Text></View>
          </View>
        </GlassCard>

        {!!r.summary && (<><Text style={styles.section}>الملخص</Text><GlassCard style={{ padding: 14 }}><Text style={styles.body}>{r.summary}</Text></GlassCard></>)}
        {!!r.diagnosis && (<><Text style={styles.section}>التشخيص</Text><GlassCard style={{ padding: 14 }}><Text style={styles.body}>{r.diagnosis}</Text></GlassCard></>)}
        {!!r.body && (<><Text style={styles.section}>تفاصيل التقرير</Text><GlassCard style={{ padding: 14 }}><Text style={styles.body}>{r.body}</Text></GlassCard></>)}
        {!!r.recommendations && (<><Text style={styles.section}>التوصيات</Text><GlassCard style={{ padding: 14 }}><Text style={styles.body}>{r.recommendations}</Text></GlassCard></>)}

        {/* Linked entities */}
        {(r.appointment_id || r.lab_booking_id || r.radiology_booking_id || r.prescription_id) && (
          <>
            <Text style={styles.section}>مرتبط بـ</Text>
            <View style={{ gap: 8 }}>
              {r.lab_booking_id && <LinkRow label="حجز تحاليل" onPress={() => router.push(`/labs/booking/view/${r.lab_booking_id}` as any)} />}
              {r.radiology_booking_id && <LinkRow label="حجز أشعة" onPress={() => router.push(`/radiology/booking/view/${r.radiology_booking_id}` as any)} />}
              {r.appointment_id && <LinkRow label="استشارة طبية" onPress={() => router.push(`/care/appointment/${r.appointment_id}` as any)} />}
              {r.prescription_id && <LinkRow label="وصفة طبية" onPress={() => router.push(`/health/prescription/${r.prescription_id}` as any)} />}
            </View>
          </>
        )}

        {/* Attachments */}
        {!!r.attachments?.length && (
          <>
            <Text style={styles.section}>المرفقات</Text>
            <View style={{ gap: 8 }}>
              {r.attachments.map((a: any, i: number) => (
                <GlassCard key={i} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
      </ScrollView>
    </ScreenGradient>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ExternalLink color={Theme.primary} size={18} />
        <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>{label}</Text>
        <Text style={{ color: Theme.primary, fontWeight: '900' }}>›</Text>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  critical: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginBottom: 12, backgroundColor: Theme.dangerSoft || '#FEE2E2', borderRadius: 10, borderWidth: 1, borderColor: Theme.danger },
  icBox: { width: 48, height: 48, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 20, marginBottom: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaTxt: { color: Theme.textMuted, fontSize: 11 },
  body: { color: Theme.text, fontSize: 13, lineHeight: 20 },
});
