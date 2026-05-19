import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Pill, FlaskConical, Scan, Stethoscope, Clock, CheckCircle2, X, RotateCcw, Calendar, AlertCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

const KIND_META: any = {
  pharmacy: { icon: Pill, color: Theme.primary, label: 'صيدلية' },
  lab: { icon: FlaskConical, color: Theme.success, label: 'تحاليل' },
  radiology: { icon: Scan, color: '#8B5CF6', label: 'أشعة' },
  doctor: { icon: Stethoscope, color: '#F59E0B', label: 'استشارة' },
};
const STATE_META: any = {
  created: { color: Theme.textMuted, label: 'تم الإنشاء', icon: Clock },
  assigned: { color: Theme.accent, label: 'تم الإسناد', icon: CheckCircle2 },
  in_progress: { color: Theme.warning || '#F59E0B', label: 'قيد التنفيذ', icon: Clock },
  completed: { color: Theme.success, label: 'مكتمل', icon: CheckCircle2 },
  cancelled: { color: Theme.danger, label: 'ملغي', icon: X },
};

type FilterKey = 'all' | 'created' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';

export default function MyBookingsTimeline() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const load = useCallback(async () => {
    try { const r: any = await api.unifiedBookings.mine(); setItems(r || []); } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = filter === 'all' ? items : items.filter(x => x.universal_state === filter);
  const counts: any = items.reduce((acc, x) => ({ ...acc, [x.universal_state]: (acc[x.universal_state] || 0) + 1 }), {});

  const cancelBooking = (it: any) => {
    Alert.alert('إلغاء الحجز', `هل تريد إلغاء ${KIND_META[it.kind]?.label}؟`, [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم، إلغاء', style: 'destructive', onPress: async () => {
        try { await api.unifiedBookings.cancel(it.kind, it.id, 'patient_cancel'); load(); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };

  const reschedule = (it: any) => {
    // Simple +1 day for demo - real UI should open date picker
    const next = new Date(Date.now() + 86400000).toISOString();
    Alert.alert('إعادة جدولة', `هل تريد إعادة جدولة الحجز إلى نفس الوقت غداً؟`, [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم', onPress: async () => {
        try { await api.unifiedBookings.reschedule(it.kind, it.id, next, 'patient_reschedule'); load(); Alert.alert('تم', 'تم تعديل الموعد'); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };

  const goToDetail = (it: any) => {
    if (it.kind === 'pharmacy') router.push(`/tracking/pharmacy/${it.id}` as any);
    else if (it.kind === 'lab') router.push(`/tracking/lab/${it.id}` as any);
    else if (it.kind === 'radiology') router.push(`/tracking/radiology/${it.id}` as any);
    else if (it.kind === 'nursing') router.push(`/tracking/nursing/${it.id}` as any);
    else if (it.kind === 'consultation') router.push(`/tracking/consultation/${it.id}` as any);
  };

  if (loading) return <ScreenGradient><View style={styles.center}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>حجوزاتي</Text><Text style={styles.sub}>{items.length} حجز عبر جميع الخدمات</Text></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 6 }}>
        {([['all', 'الكل', items.length], ['created', 'جديد', counts.created || 0], ['assigned', 'تم الإسناد', counts.assigned || 0], ['in_progress', 'جاري', counts.in_progress || 0], ['completed', 'مكتمل', counts.completed || 0], ['cancelled', 'ملغي', counts.cancelled || 0]] as [FilterKey, string, number][]).map(([k, l, c]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k)} style={[styles.chip, filter === k && styles.chipActive]}>
            <Text style={[styles.chipTxt, filter === k && { color: '#fff' }]}>{l} ({c})</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {filtered.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <Calendar color={Theme.textMuted} size={40} />
            <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 10 }}>لا توجد حجوزات</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>ابدأ بحجز خدمة من الصفحة الرئيسية</Text>
          </GlassCard>
        ) : filtered.map((it: any) => {
          const km = KIND_META[it.kind] || KIND_META.pharmacy;
          const sm = STATE_META[it.universal_state];
          const Icon = km.icon;
          return (
            <TouchableOpacity key={`${it.kind}-${it.id}`} onPress={() => goToDetail(it)} activeOpacity={0.85}>
              <GlassCard style={{ padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: km.color }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.icBox, { backgroundColor: km.color + '22' }]}><Icon color={km.color} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{it.title_ar}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>#{String(it.tracking_id).slice(-8).toUpperCase()} · {it.total} ر.س</Text>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: sm.color + '22' }}>
                    <Text style={{ color: sm.color, fontWeight: '900', fontSize: 10 }}>{sm.label}</Text>
                  </View>
                </View>
                {it.scheduled_at && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6 }}>📅 {new Date(it.scheduled_at).toLocaleString('ar-SA')}</Text>}
                {(it.can_cancel || it.can_reschedule) && (
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                    {it.can_reschedule && <TouchableOpacity onPress={() => reschedule(it)} style={[styles.actBtn, { backgroundColor: Theme.primarySoft }]}><RotateCcw color={Theme.primary} size={12} /><Text style={[styles.actTxt, { color: Theme.primary }]}>إعادة جدولة</Text></TouchableOpacity>}
                    {it.can_cancel && <TouchableOpacity onPress={() => cancelBooking(it)} style={[styles.actBtn, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={12} /><Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text></TouchableOpacity>}
                  </View>
                )}
              </GlassCard>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  actTxt: { fontSize: 11, fontWeight: '900' },
});
