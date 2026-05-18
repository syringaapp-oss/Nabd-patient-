import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Stethoscope, ChevronLeft, ChevronRight, Calendar, MapPin } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);
const STATE_COLORS: Record<string, string> = { CREATED: Theme.warning, CONFIRMED: Theme.primary, PROVIDER_ASSIGNED: '#8B5CF6', EN_ROUTE: '#06B6D4', IN_PROGRESS: '#F59E0B', COMPLETED: Theme.success, CANCELLED: Theme.danger };
const STATE_LABELS: Record<string, string> = { CREATED: 'جديد', CONFIRMED: 'مؤكد', PROVIDER_ASSIGNED: 'تم تعيين مزود', EN_ROUTE: 'في الطريق', IN_PROGRESS: 'جاري الخدمة', COMPLETED: 'مكتمل', CANCELLED: 'ملغي' };

export default function HomeCareBookingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');

  const load = useCallback(async () => { setLoading(true); try { setItems(await api.homeCare.myBookings() || []); } finally { setLoading(false); setRefreshing(false); } }, []);
  useEffect(() => { load(); }, [load]);

  const visible = items.filter((b) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ['CREATED', 'CONFIRMED', 'PROVIDER_ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS'].includes(b.state);
    if (filter === 'completed') return b.state === 'COMPLETED';
    if (filter === 'cancelled') return b.state === 'CANCELLED';
    return true;
  });

  const cancel = (id: string) => {
    Alert.alert('إلغاء الحجز', 'هل أنت متأكد؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم، إلغاء', style: 'destructive', onPress: async () => { try { await api.homeCare.cancel(id); load(); } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); } } },
    ]);
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('home_care.bookings.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 8 }}>
        {[{ k: 'all', l: 'الكل' }, { k: 'active', l: 'نشط' }, { k: 'completed', l: 'مكتمل' }, { k: 'cancelled', l: 'ملغي' }].map((f) => (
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
              <GlassCard key={b.id} style={{ padding: 14 }}>
                <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <View style={styles.icBox}><Stethoscope color={Theme.primary} size={20} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }} numberOfLines={1}>{b.service_name_ar}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Calendar color={Theme.textMuted} size={11} />
                      <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{new Date(b.scheduled_at).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })}</Text>
                    </View>
                    {!!b.address?.address && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}><MapPin color={Theme.textMuted} size={11} /><Text style={{ color: Theme.textMuted, fontSize: 10 }} numberOfLines={1}>{b.address.address}</Text></View>}
                    <Text style={{ color: Theme.primary, fontSize: 10, marginTop: 4, fontWeight: '700' }}>{b.tracking_id || b.id?.slice(0, 8)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 14 }}>{b.total} {t('common.currency')}</Text>
                    <View style={[styles.pill, { backgroundColor: (STATE_COLORS[b.state] || Theme.textMuted) + '22' }]}><Text style={[styles.pillTxt, { color: STATE_COLORS[b.state] || Theme.textMuted }]}>{STATE_LABELS[b.state] || b.state}</Text></View>
                  </View>
                </View>
                {['CREATED', 'CONFIRMED'].includes(b.state) && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <TouchableOpacity onPress={() => cancel(b.id)} style={[styles.actionBtn, { backgroundColor: Theme.dangerSoft || '#FEE2E2' }]}>
                      <Text style={{ color: Theme.danger, fontSize: 11, fontWeight: '900' }}>إلغاء</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </GlassCard>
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
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pillTxt: { fontSize: 10, fontWeight: '800' },
  actionBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
});
