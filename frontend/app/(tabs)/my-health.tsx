import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, FileText, User as UserIcon, Globe, LogOut, ChevronRight, Heart, Pill } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState, LoadingState } from '@/src/components/States';
import { Theme, STATE_COLOR } from '@/src/theme';
import { t, isRTL, getLang, Lang } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/** My Health tab — health timeline + profile + settings unified per spec. */
export default function MyHealthTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout, changeLang } = useApp();
  const [appts, setAppts] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const [a, o] = await Promise.all([api.care.appointments.mine().catch(() => []), api.orders.mine().catch(() => [])]);
      setAppts(a || []); setOrders(o || []);
    } finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  const upcoming = (appts || []).filter((a: any) => ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'].includes(a.status));

  const cycleLang = async () => {
    const order: Lang[] = ['ar', 'en', 'ur'];
    const next = order[(order.indexOf(getLang()) + 1) % order.length];
    await changeLang(next);
  };
  const doLogout = () => {
    Alert.alert(t('auth.logout'), '', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('auth.logout'), style: 'destructive', onPress: async () => { await logout(); router.replace('/auth/login' as any); } },
    ]);
  };

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        {/* Header card with user */}
        <GlassCard style={styles.userCard}>
          <View style={styles.avatar}><Text style={{ fontSize: 28 }}>🧑</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name || t('auth.guest')}</Text>
            <Text style={styles.userPhone} numberOfLines={1}>{user?.phone}</Text>
          </View>
        </GlassCard>

        {/* Upcoming appointments */}
        <Text style={styles.section}>{t('appts.upcoming')}</Text>
        {appts === null ? (
          <LoadingState />
        ) : upcoming.length === 0 ? (
          <GlassCard style={{ padding: 18 }}>
            <EmptyState icon="📅" title={t('appts.empty_title')} subtitle={t('appts.empty_sub')}
              action={{ label: t('care.book_now'), onPress: () => router.push('/(tabs)' as any) }} />
          </GlassCard>
        ) : (
          <View style={{ gap: 8 }}>
            {upcoming.slice(0, 3).map((a: any) => (
              <TouchableOpacity key={a.id} onPress={() => router.push(`/care/appointments` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Calendar color={Theme.accent} size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{t(`care.modes.${a.service_type}`)}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(a.slot_start).toLocaleString(isRTL() ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: Theme.accentSoft }}>
                    <Text style={{ color: Theme.accent, fontSize: 10, fontWeight: '800' }}>{t(`appt.state.${a.status}`)}</Text>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => router.push('/care/appointments' as any)} activeOpacity={0.85}>
              <Text style={{ color: Theme.primary, fontSize: 12, fontWeight: '800', textAlign: 'center', paddingVertical: 8 }}>{t('appts.title')} →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Past orders (pharmacy) */}
        <Text style={styles.section}>{t('health.section.timeline')}</Text>
        {orders === null ? <LoadingState /> :
         orders.length === 0 ? (
          <GlassCard style={{ padding: 18 }}>
            <EmptyState icon="🏥" title={t('health.empty_title')} subtitle={t('health.empty_subtitle')} />
          </GlassCard>
         ) : (
          <View style={{ gap: 8 }}>
            {orders.slice(0, 5).map((o: any) => (
              <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Pill color={Theme.primary} size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{(o.items || []).length} دواء • {o.total} {t('common.currency')}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(o.createdAt).toLocaleDateString(isRTL() ? 'ar-EG' : 'en-US')}</Text>
                  </View>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: (STATE_COLOR[o.state] || Theme.primary) + '20' }}>
                    <Text style={{ color: STATE_COLOR[o.state] || Theme.primary, fontSize: 10, fontWeight: '800' }}>{t(`order.state.${o.state}`)}</Text>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
         )}

        {/* Settings */}
        <Text style={styles.section}>{t('profile.title')}</Text>
        <View style={{ gap: 8 }}>
          <Row icon={<Globe color={Theme.primary} size={18} />} label={t('profile.language')} value={getLang().toUpperCase()} onPress={cycleLang} />
          <Row icon={<LogOut color={Theme.danger} size={18} />} label={t('auth.logout')} onPress={doLogout} danger />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Row({ icon, label, value, onPress, danger }: any) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: (danger ? Theme.dangerSoft : Theme.primarySoft), alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
        <Text style={{ flex: 1, color: danger ? Theme.danger : Theme.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
        {!!value && <Text style={{ color: Theme.textMuted, fontSize: 12, fontWeight: '700' }}>{value}</Text>}
        <ChevronRight color={Theme.textMuted} size={16} />
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  userCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  avatar: { width: 56, height: 56, borderRadius: 18, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  userPhone: { color: Theme.textMuted, fontSize: 12, marginTop: 3 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 18, marginBottom: 8 },
});
