import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Scan, ChevronLeft, ChevronRight, Calendar } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { formatDateTime } from '@/src/utils/calendar';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

const STATE_COLORS: Record<string, string> = {
  PENDING: Theme.warning,
  CONFIRMED: Theme.primary,
  SCHEDULED: '#06B6D4',
  IN_PROGRESS: '#8B5CF6',
  COMPLETED: Theme.success,
  REPORT_PUBLISHED: Theme.success,
  CANCELLED: Theme.danger,
};
const STATE_LABELS: Record<string, string> = {
  PENDING: 'بانتظار التأكيد',
  CONFIRMED: 'مؤكد',
  SCHEDULED: 'تم جدولته',
  IN_PROGRESS: 'جارٍ تصوير الأشعة',
  COMPLETED: 'اكتمل التصوير',
  REPORT_PUBLISHED: 'تم نشر التقرير',
  CANCELLED: 'ملغي',
};

export default function RadiologyBookingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'reported' | 'cancelled'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems((await api.radiology.myBookings()) || []); } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const visible = items.filter((b) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ['PENDING', 'CONFIRMED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(b.state);
    if (filter === 'reported') return b.state === 'REPORT_PUBLISHED';
    if (filter === 'cancelled') return b.state === 'CANCELLED';
    return true;
  });

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>حجوزات الأشعة</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 8 }}>
        {[{ k: 'all', l: 'الكل' }, { k: 'active', l: 'نشطة' }, { k: 'reported', l: 'جاهزة' }, { k: 'cancelled', l: 'ملغية' }].map((f) => (
          <TouchableOpacity key={f.k} onPress={() => setFilter(f.k as any)} style={[styles.chip, filter === f.k && styles.chipActive]}>
            <Text style={[styles.chipTxt, filter === f.k && { color: Theme.primary }]}>{f.l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : visible.length === 0 ? (
          <GlassCard style={{ padding: 24, marginTop: 12 }}><Text style={{ color: Theme.textMuted, textAlign: 'center' }}>لا توجد حجوزات</Text></GlassCard>
        ) : (
          <View style={{ gap: 10 }}>
            {visible.map((b) => (
              <TouchableOpacity key={b.id} activeOpacity={0.85} onPress={() => router.push(`/radiology/booking/view/${b.id}` as any)}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.icBox}><Scan color={Theme.primary} size={20} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }} numberOfLines={1}>
                        {b.items?.[0]?.name_ar} {(b.items?.length || 0) > 1 ? `+${b.items.length - 1}` : ''}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                        <Calendar color={Theme.textMuted} size={11} />
                        <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{formatDateTime(b.scheduled_at)}</Text>
                      </View>
                      <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 2 }}>{b.tracking_id || b.id?.slice(0, 8)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 14 }}>{b.total} {t('common.currency')}</Text>
                      <View style={[styles.pill, { backgroundColor: (STATE_COLORS[b.state] || Theme.textMuted) + '22' }]}>
                        <Text style={[styles.pillTxt, { color: STATE_COLORS[b.state] || Theme.textMuted }]}>{STATE_LABELS[b.state] || b.state}</Text>
                      </View>
                    </View>
                    <Chevron />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  icBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 4 },
  pillTxt: { fontSize: 10, fontWeight: '800' },
});
