import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Alert, TextInput, Platform } from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Pill, FlaskConical, Scan, Stethoscope, Heart, Clock, CheckCircle2, X, RotateCcw, Calendar, Search, MessageCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';

const KIND_META: any = {
  pharmacy: { icon: Pill, color: Theme.primary, label: 'صيدلية' },
  lab: { icon: FlaskConical, color: Theme.success, label: 'تحاليل' },
  radiology: { icon: Scan, color: '#8B5CF6', label: 'أشعة' },
  nursing: { icon: Heart, color: '#EC4899', label: 'رعاية منزلية' },
  consultation: { icon: Stethoscope, color: '#F59E0B', label: 'استشارة' },
  doctor: { icon: Stethoscope, color: '#F59E0B', label: 'استشارة' },
};

const STATE_META: any = {
  REQUESTED: { color: Theme.textMuted, label: 'تم الإنشاء' },
  MATCHING: { color: Theme.warning || '#F59E0B', label: 'جاري البحث' },
  ASSIGNED: { color: Theme.accent || '#3B82F6', label: 'تم الإسناد' },
  CONFIRMED: { color: Theme.success, label: 'تم التأكيد' },
  IN_PROGRESS: { color: '#0EA5E9', label: 'قيد التنفيذ' },
  COMPLETED: { color: Theme.success, label: 'مكتمل' },
  CANCELLED: { color: Theme.danger, label: 'ملغي' },
  // Legacy lower-case fallbacks
  created: { color: Theme.textMuted, label: 'تم الإنشاء' },
  assigned: { color: Theme.accent || '#3B82F6', label: 'تم الإسناد' },
  in_progress: { color: '#0EA5E9', label: 'قيد التنفيذ' },
  completed: { color: Theme.success, label: 'مكتمل' },
  cancelled: { color: Theme.danger, label: 'ملغي' },
};

type FilterKey = 'all' | 'active' | 'upcoming' | 'completed' | 'cancelled';

const FILTER_GROUPS: Record<Exclude<FilterKey, 'all'>, string[]> = {
  upcoming:  ['REQUESTED', 'MATCHING', 'ASSIGNED', 'CONFIRMED', 'created', 'assigned'],
  active:    ['IN_PROGRESS', 'in_progress'],
  completed: ['COMPLETED', 'completed'],
  cancelled: ['CANCELLED', 'cancelled'],
};

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'upcoming', label: 'قادمة' },
  { key: 'active', label: 'جارية' },
  { key: 'completed', label: 'مكتملة' },
  { key: 'cancelled', label: 'ملغاة' },
];

export default function MyBookingsTimeline() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try { const r: any = await api.unifiedBookings.mine(); setItems(Array.isArray(r) ? r : []); } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const counts = useMemo(() => {
    const c: Record<FilterKey, number> = { all: items.length, active: 0, upcoming: 0, completed: 0, cancelled: 0 };
    for (const it of items) {
      const us = it.universal_state;
      (Object.keys(FILTER_GROUPS) as (keyof typeof FILTER_GROUPS)[]).forEach(k => {
        if (FILTER_GROUPS[k].includes(us)) c[k as FilterKey]++;
      });
    }
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    let list = filter === 'all' ? items : items.filter((x: any) => FILTER_GROUPS[filter as Exclude<FilterKey, 'all'>]?.includes(x.universal_state));
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((x: any) => (x.title_ar || '').toLowerCase().includes(q) || String(x.tracking_id || '').toLowerCase().includes(q) || (KIND_META[x.kind]?.label || '').includes(q));
    return list;
  }, [items, filter, search]);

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
    const next = new Date(Date.now() + 86400000).toISOString();
    Alert.alert('إعادة جدولة', 'هل تريد إعادة جدولة الحجز إلى نفس الوقت غداً؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم', onPress: async () => {
        try { await api.unifiedBookings.reschedule(it.kind, it.id, next, 'patient_reschedule'); load(); Alert.alert('تم', 'تم تعديل الموعد'); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };

  const goToDetail = (it: any) => router.push(`/tracking/${it.kind}/${it.id}` as any);

  if (loading) return <ScreenGradient><View style={styles.center}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>حجوزاتي</Text>
          <Text style={styles.sub}>{items.length} حجز عبر جميع الخدمات</Text>
        </View>
      </View>

      {/* SEARCH */}
      <View style={[styles.searchBox, { marginHorizontal: 14, marginTop: 10 }]}>
        <Search color={Theme.textMuted} size={16} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="بحث برقم الحجز أو الخدمة..."
          placeholderTextColor={Theme.textSubtle}
          style={styles.searchInput}
          textAlign={Platform.OS === 'web' ? 'right' : 'right'}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
            <X color={Theme.textMuted} size={16} />
          </TouchableOpacity>
        )}
      </View>

      {/* FILTER CHIPS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 6 }}>
        {FILTERS.map(({ key, label }) => (
          <TouchableOpacity key={key} onPress={() => setFilter(key)} style={[styles.chip, filter === key && styles.chipActive]}>
            <Text style={[styles.chipTxt, filter === key && { color: '#fff' }]}>{label} ({counts[key] || 0})</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {filtered.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <Calendar color={Theme.textMuted} size={40} />
            <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 10 }}>لا توجد حجوزات</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>
              {search ? `لا نتائج لـ "${search}"` : 'ابدأ بحجز خدمة من الصفحة الرئيسية'}
            </Text>
          </GlassCard>
        ) : filtered.map((it: any) => {
          const km = KIND_META[it.kind] || KIND_META.pharmacy;
          const sm = STATE_META[it.universal_state] || { color: Theme.textMuted, label: it.universal_state };
          const Icon = km.icon;
          return (
            <TouchableOpacity key={`${it.kind}-${it.id}`} onPress={() => goToDetail(it)} activeOpacity={0.85}>
              <GlassCard style={{ padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: km.color }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.icBox, { backgroundColor: km.color + '22' }]}><Icon color={km.color} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{it.title_ar || km.label}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>
                      #{String(it.tracking_id || it.id).slice(-8).toUpperCase()}
                      {it.total != null ? ` · ${Math.round(it.total)} ر.س` : ''}
                    </Text>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: sm.color + '22' }}>
                    <Text style={{ color: sm.color, fontWeight: '900', fontSize: 10 }}>{sm.label}</Text>
                  </View>
                </View>
                {it.scheduled_at && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
                    <Clock color={Theme.textMuted} size={11} />
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{new Date(it.scheduled_at).toLocaleString('ar-SA')}</Text>
                  </View>
                )}
                  {it.kind === 'pharmacy' && it.basket_review_status === 'submitted_for_patient_approval' && (
                    <TouchableOpacity onPress={() => router.push(`/pharmacy/basket-review/${it.id}` as any)} style={[styles.actBtn, { backgroundColor: Theme.warning, marginTop: 6 }]}>
                      <Text style={[styles.actTxt, { color: '#fff' }]}>راجع السلة قبل الدفع</Text>
                    </TouchableOpacity>
                  )}
                {(it.can_cancel || it.can_reschedule) && (
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                    {it.can_reschedule && (
                      <TouchableOpacity onPress={() => reschedule(it)} style={[styles.actBtn, { backgroundColor: Theme.primarySoft }]}>
                        <RotateCcw color={Theme.primary} size={12} />
                        <Text style={[styles.actTxt, { color: Theme.primary }]}>إعادة جدولة</Text>
                      </TouchableOpacity>
                    )}
                    {it.can_cancel && (
                      <TouchableOpacity onPress={() => cancelBooking(it)} style={[styles.actBtn, { backgroundColor: Theme.dangerSoft }]}>
                        <X color={Theme.danger} size={12} />
                        <Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={(e: any) => { e?.stopPropagation?.(); router.push(`/chat/${it.kind}/${it.id}` as any); }} style={[styles.actBtn, { backgroundColor: Theme.bgSoft }]}>
                      <MessageCircle color={Theme.text} size={12} />
                      <Text style={[styles.actTxt, { color: Theme.text }]}>محادثة</Text>
                    </TouchableOpacity>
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
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: Theme.borderSoft },
  searchInput: { flex: 1, color: Theme.text, fontSize: 13 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  actTxt: { fontSize: 11, fontWeight: '900' },
});
