import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Share, Alert, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, FileText, Pill, RefreshCw, Share2, ExternalLink, Clock, User, Building2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

const STATE_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  CREATED_BY_DOCTOR: { label: 'صادرة عن الطبيب', color: '#0EA5E9', bg: '#E0F2FE' },
  SENT_TO_PHARMACY: { label: 'مرسلة للصيدلية', color: '#8B5CF6', bg: '#EDE9FE' },
  FULFILLED: { label: 'تم الصرف', color: '#22C55E', bg: '#DCFCE7' },
  CANCELLED: { label: 'ملغية', color: '#EF4444', bg: '#FEE2E2' },
};

export default function PrescriptionDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addCustomItem, addToCart } = useApp() as any;
  const [r, setR] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.prescriptions.one(String(id));
      setR(data);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const share = async () => {
    if (!r) return;
    const txt = `وصفة طبية #${String(r.id).slice(0, 6)}\n${(r.items || []).map((i: any) => `• ${i.medicine_name_ar || i.medicine_name_en} ${i.dose ? '(' + i.dose + ')' : ''}`).join('\n')}\n\nتطبيق نبض`;
    try {
      if (Platform.OS === 'web') {
        // @ts-ignore
        if (navigator.share) await navigator.share({ title: 'وصفة طبية', text: txt });
        else { /* @ts-ignore */ await navigator.clipboard.writeText(txt); Alert.alert('تم النسخ'); }
      } else {
        await Share.share({ title: 'وصفة طبية - نبض', message: txt });
      }
    } catch {}
  };

  const refill = async () => {
    if (!r?.items?.length) return;
    let added = 0;
    for (const item of r.items) {
      if (item.medicine_id) {
        addToCart?.({
          medicine_id: item.medicine_id,
          name_ar: item.medicine_name_ar || item.medicine_name_en || 'دواء',
          name_en: item.medicine_name_en,
          price: 0, // pharmacy will price
          qty: item.quantity || 1,
          requires_prescription: true,
          prescription_image: r.upload_image,
        });
      } else {
        addCustomItem?.({
          name_ar: item.medicine_name_ar || 'دواء',
          name_en: item.medicine_name_en,
          notes: [item.dose, item.instructions].filter(Boolean).join(' • '),
          qty: item.quantity || 1,
        });
      }
      added++;
    }
    Alert.alert('تم إضافة الأدوية للسلة', `${added} عنصر • سيتم مراجعة الوصفة من قِبل الصيدلية`);
    router.push('/pharmacy/cart' as any);
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!r) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Theme.textMuted }}>الوصفة غير موجودة</Text></View></ScreenGradient>;

  const stateInfo = STATE_LABEL[r.state] || { label: r.state, color: Theme.textMuted, bg: Theme.bgSoft };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تفاصيل الوصفة</Text>
        <TouchableOpacity onPress={share} style={styles.iconBtn} hitSlop={8}><Share2 color={Theme.primary} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}>
        {/* HEADER CARD */}
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.icBig, { backgroundColor: Theme.accentSoft }]}><FileText color={Theme.accent} size={28} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>وصفة #{String(r.id).slice(0, 6).toUpperCase()}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{new Date(r.createdAt).toLocaleDateString('ar-SA')}</Text>
            </View>
            <View style={[styles.statePill, { backgroundColor: stateInfo.bg }]}>
              <Text style={{ color: stateInfo.color, fontWeight: '900', fontSize: 11 }}>{stateInfo.label}</Text>
            </View>
          </View>

          {!!r.diagnosis && (
            <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderColor: Theme.borderSoft }}>
              <Text style={styles.lbl}>التشخيص</Text>
              <Text style={styles.bodyTxt}>{r.diagnosis}</Text>
            </View>
          )}

          {!!r.notes && (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.lbl}>ملاحظات الطبيب</Text>
              <Text style={styles.bodyTxt}>{r.notes}</Text>
            </View>
          )}
        </GlassCard>

        {/* RX IMAGE */}
        {!!r.upload_image && (
          <>
            <Text style={styles.section}>صورة الوصفة</Text>
            <GlassCard style={{ padding: 8 }}>
              <Image source={{ uri: r.upload_image.startsWith('data:') ? r.upload_image : `data:image/jpeg;base64,${r.upload_image}` }} style={{ width: '100%', aspectRatio: 0.75, borderRadius: 12, resizeMode: 'contain' }} />
            </GlassCard>
          </>
        )}

        {/* MEDICATIONS LIST */}
        {!!r.items?.length && (
          <>
            <Text style={styles.section}>الأدوية الموصوفة ({r.items.length})</Text>
            <View style={{ gap: 8 }}>
              {r.items.map((it: any, idx: number) => (
                <GlassCard key={idx} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icMid, { backgroundColor: Theme.successSoft }]}><Pill color={Theme.success} size={20} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{it.medicine_name_ar || it.medicine_name_en || '—'}</Text>
                      {!!it.active_ingredient && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{it.active_ingredient}</Text>}
                    </View>
                    {it.is_manual_entry && (
                      <View style={[styles.miniPill, { backgroundColor: Theme.warningSoft }]}>
                        <Text style={{ color: Theme.warning, fontSize: 9, fontWeight: '900' }}>غير موثّق</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {!!it.dose && <Tag icon="💊" label={it.dose} />}
                    {!!it.times_per_day && <Tag icon="🕐" label={`${it.times_per_day}× يوم`} />}
                    {!!it.frequency_hours && <Tag icon="⏱️" label={`كل ${it.frequency_hours} ساعة`} />}
                    {!!it.duration_days && <Tag icon="📅" label={`${it.duration_days} يوم`} />}
                    {!!it.quantity && <Tag icon="📦" label={`${it.quantity} وحدة`} />}
                  </View>
                  {!!it.instructions && (
                    <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 8, fontStyle: 'italic' }}>📝 {it.instructions}</Text>
                  )}
                </GlassCard>
              ))}
            </View>
          </>
        )}

        {/* LINKS */}
        {(!!r.appointment_id || !!r.order_id || !!r.doctor_id) && (
          <>
            <Text style={styles.section}>روابط ذات صلة</Text>
            <GlassCard style={{ padding: 4 }}>
              {!!r.appointment_id && (
                <TouchableOpacity onPress={() => router.push(`/care/booking/${r.appointment_id}` as any)} style={styles.linkRow}>
                  <View style={[styles.icSmall, { backgroundColor: Theme.primarySoft }]}><User color={Theme.primary} size={16} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>الاستشارة الأصلية</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>عرض تفاصيل الموعد</Text>
                  </View>
                  <ExternalLink color={Theme.textMuted} size={14} />
                </TouchableOpacity>
              )}
              {!!r.order_id && (
                <TouchableOpacity onPress={() => router.push(`/order/${r.order_id}` as any)} style={styles.linkRow}>
                  <View style={[styles.icSmall, { backgroundColor: Theme.successSoft }]}><Pill color={Theme.success} size={16} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>طلب الصيدلية المرتبط</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>تتبع حالة الطلب</Text>
                  </View>
                  <ExternalLink color={Theme.textMuted} size={14} />
                </TouchableOpacity>
              )}
              {!!r.pharmacy_id && (
                <View style={styles.linkRow}>
                  <View style={[styles.icSmall, { backgroundColor: Theme.bgSoft }]}><Building2 color={Theme.textMuted} size={16} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>الصيدلية المُصرَّفة منها</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>#{String(r.pharmacy_id).slice(0, 8)}</Text>
                  </View>
                </View>
              )}
            </GlassCard>
          </>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Bottom Action Bar — Refill button */}
      {r.state !== 'CANCELLED' && !!r.items?.length && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <TouchableOpacity onPress={refill} style={styles.refillBtn} activeOpacity={0.85}>
            <RefreshCw color="#fff" size={16} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>إعادة طلب الأدوية (Refill)</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScreenGradient>
  );
}

function Tag({ icon, label }: { icon?: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, backgroundColor: Theme.bgSoft }}>
      {!!icon && <Text style={{ fontSize: 11 }}>{icon}</Text>}
      <Text style={{ color: Theme.text, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  icBig: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  icMid: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icSmall: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 22, marginBottom: 8 },
  statePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  miniPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '800', marginBottom: 4 },
  bodyTxt: { color: Theme.text, fontSize: 13, lineHeight: 20 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 10 },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: Theme.surfaceStrong, borderTopWidth: 1, borderColor: Theme.borderSoft },
  refillBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: Theme.primary },
});
