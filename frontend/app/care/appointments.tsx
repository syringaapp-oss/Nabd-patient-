import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Calendar, Clock, Stethoscope, Video, Home as HomeIcon, X, Wifi } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, EmptyState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useSocket, useSocketEvent } from '@/src/hooks/useSocket';

const STATE_COLORS: Record<string, string> = {
  PENDING: '#F59E0B',
  CONFIRMED: '#10B981',
  RESCHEDULED: '#8B5CF6',
  CHECKED_IN: '#0EA5E9',
  IN_PROGRESS: '#0EA5E9',
  COMPLETED: '#22C55E',
  CANCELLED: '#EF4444',
  NO_SHOW: '#94A3B8',
};

export default function AppointmentsList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [data, setData] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try { setData(await api.care.appointments.mine()); }
    catch (e: any) { setError(e?.message || t('common.error')); setData([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Realtime: live updates on appointment state transitions
  const { connected } = useSocket();
  useSocketEvent('appointment_event', (payload) => {
    // Re-fetch on any change. (Could also patch in-place for snappier UX.)
    load();
  });

  const onRefresh = async () => { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } };

  const filtered = (data || []).filter((a) => {
    const isUpcoming = ['PENDING', 'CONFIRMED', 'RESCHEDULED', 'CHECKED_IN', 'IN_PROGRESS'].includes(a.status);
    return tab === 'upcoming' ? isUpcoming : !isUpcoming;
  });

  const Back = isRTL() ? ArrowRight : ArrowLeft;

  const doCancel = (id: string) => {
    Alert.alert(t('appts.cancel'), '', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('appts.cancel'), style: 'destructive', onPress: async () => {
        try { await api.care.appointments.cancel(id); load(); }
        catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
      }},
    ]);
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.topTitle}>{t('appts.title')}</Text>
          {connected && <View style={styles.liveDot} />}
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity onPress={() => setTab('upcoming')} style={[styles.tabBtn, tab === 'upcoming' && styles.tabActive]}>
          <Text style={[styles.tabText, tab === 'upcoming' && { color: Theme.primary }]}>{t('appts.upcoming')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('past')} style={[styles.tabBtn, tab === 'past' && styles.tabActive]}>
          <Text style={[styles.tabText, tab === 'past' && { color: Theme.primary }]}>{t('appts.past')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}>
        {data === null ? <LoadingState /> :
         error ? <ErrorState message={error} onRetry={load} /> :
         filtered.length === 0 ? (
          <GlassCard style={{ padding: 18, marginTop: 18 }}>
            <EmptyState icon="📅" title={t('appts.empty_title')} subtitle={t('appts.empty_sub')}
              action={{ label: t('care.book_now'), onPress: () => router.replace('/(tabs)' as any) }} />
          </GlassCard>
         ) : (
          <View style={{ gap: 10, marginTop: 6 }}>
            {filtered.map((a) => {
              const Icon = a.service_type === 'clinic' ? Stethoscope : a.service_type === 'video' ? Video : HomeIcon;
              const color = STATE_COLORS[a.status] || Theme.primary;
              const canCancel = ['PENDING', 'CONFIRMED'].includes(a.status);
              return (
                <TouchableOpacity key={a.id} activeOpacity={0.88} onPress={() => router.push(`/care/appointment/${a.id}` as any)}>
                <GlassCard style={{ padding: 14, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon color={Theme.primary} size={20} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t(`care.service.${a.service_type}`)}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                        <Clock color={Theme.textMuted} size={11} />
                        <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{new Date(a.slot_start).toLocaleString(isRTL() ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
                      </View>
                    </View>
                    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: color + '20' }}>
                      <Text style={{ color, fontSize: 10, fontWeight: '800' }}>{t(`appt.state.${a.status}`)}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: Theme.borderSoft, paddingTop: 8 }}>
                    <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{a.price} {t('common.currency')}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, fontWeight: '800' }}>التفاصيل {isRTL() ? '‹' : '›'}</Text>
                      {canCancel && (
                        <TouchableOpacity onPress={(e) => { e.stopPropagation?.(); doCancel(a.id); }} style={styles.cancelBtn}>
                          <X color={Theme.danger} size={12} />
                          <Text style={{ color: Theme.danger, fontWeight: '800', fontSize: 11 }}>{t('appts.cancel')}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </GlassCard>
                </TouchableOpacity>
              );
            })}
          </View>
         )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  topbar: { paddingHorizontal: 18, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFFcc', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  tabRow: { flexDirection: 'row', paddingHorizontal: 18, gap: 8, marginBottom: 10 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  tabText: { color: Theme.text, fontWeight: '800', fontSize: 13 },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: Theme.dangerSoft },
  liveDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: '#10B981' },
});
