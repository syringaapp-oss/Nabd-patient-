import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogOut, Truck, MapPin, Package, CheckCircle, Clock } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { LoadingState, EmptyState } from '@/src/components/States';
import { Theme, STATE_COLOR } from '@/src/theme';
import { useApp } from '@/src/contexts/AppContext';
import { driverApi } from '@/src/api/roles';
import { useRealtime } from '@/src/api/socket';
import { t, isRTL } from '@/src/i18n';

export default function DriverHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useApp();
  const [shift, setShift] = useState<any>(null);
  const [available, setAvailable] = useState<any[] | null>(null);
  const [active, setActive] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const [s, av, ac] = await Promise.all([driverApi.shift().catch(() => null), driverApi.available().catch(() => []), driverApi.active().catch(() => [])]);
      setShift(s); setAvailable(av || []); setActive(ac || []);
    } finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  // Realtime: refresh queue on order events
  useRealtime({ order_event: () => load(), notification: () => load() });

  const isOnline = !!shift && shift.status !== 'offline';
  const toggleStatus = async () => {
    setBusy(true);
    try {
      if (isOnline) { await driverApi.offline(); setShift(null); }
      else { const s = await driverApi.online({ lat: 24.7136, lng: 46.6753 }); setShift(s); }
      await load();
    } catch (e: any) { Alert.alert(t('common.error'), e?.message); }
    finally { setBusy(false); }
  };

  const onAccept = async (id: string) => {
    try { await driverApi.accept(id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onPickup = async (id: string) => {
    try { await driverApi.pickup(id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onDeliver = async (id: string) => {
    try { await driverApi.deliver(id, {}); await load(); Alert.alert('✓', t('orders.tracking_title')); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onLogout = async () => { await logout(); router.replace('/auth/login'); };

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('driver.welcome')}</Text>
            <Text style={styles.userName}>{user?.full_name}</Text>
          </View>
          <TouchableOpacity onPress={onLogout} style={styles.iconBtn}><LogOut color={Theme.danger} size={18} /></TouchableOpacity>
        </View>

        {/* Online toggle card */}
        <GlassCard style={[styles.onlineCard, { backgroundColor: isOnline ? Theme.accentSoft : Theme.bgSoft, borderColor: isOnline ? 'rgba(16,185,129,0.4)' : Theme.borderSoft }]}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: isOnline ? Theme.accent : Theme.textSubtle, alignItems: 'center', justifyContent: 'center' }}>
              <Truck color="#fff" size={26} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>{isOnline ? t('driver.online') : t('driver.offline')}</Text>
              {!!shift && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{t('driver.deliveries')}: {shift.deliveries_completed} • {t('driver.earnings')}: {shift.earnings} {t('common.currency')}</Text>}
            </View>
            <Switch value={isOnline} onValueChange={toggleStatus} disabled={busy} trackColor={{ false: Theme.borderSoft, true: Theme.accent }} thumbColor="#fff" />
          </View>
        </GlassCard>

        {/* Active orders */}
        {active.length > 0 && (
          <>
            <Text style={styles.section}>{t('driver.my_active')}</Text>
            <View style={{ gap: 10 }}>
              {active.map((o) => (
                <OrderCard key={o.id} order={o}
                  primaryAction={o.state === 'ASSIGNED_TO_DELIVERY' ? { label: t('driver.pickup'), onPress: () => onPickup(o.id), color: Theme.warning } :
                    o.state === 'OUT_FOR_DELIVERY' ? { label: t('driver.mark_delivered'), onPress: () => onDeliver(o.id), color: Theme.success } : undefined} />
              ))}
            </View>
          </>
        )}

        {/* Available orders */}
        <Text style={styles.section}>{t('driver.available_orders')}</Text>
        {available === null ? <LoadingState /> :
         available.length === 0 ? <EmptyState icon="📦" title={t('driver.no_available')} subtitle={isOnline ? t('driver.waiting_subtitle') : t('driver.go_online_first')} /> :
         (<View style={{ gap: 10 }}>
           {available.map((o) => (
             <OrderCard key={o.id} order={o}
               primaryAction={{ label: t('driver.accept'), onPress: () => onAccept(o.id), color: Theme.primary }} />
           ))}
         </View>)}
      </ScrollView>
    </ScreenGradient>
  );
}

function OrderCard({ order, primaryAction }: { order: any; primaryAction?: { label: string; onPress: () => void; color: string } }) {
  const itemCount = order.items?.length || 0;
  return (
    <GlassCard style={{ padding: 14 }}>
      <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Package color={Theme.primary} size={22} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14 }}>{t('orders.order_number', { n: String(order.id).substring(0, 6) })}</Text>
          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{itemCount} {t('common.qty')} • {order.total} {t('common.currency')}</Text>
          {!!order.delivery_address?.address && <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 4 }} numberOfLines={1}><MapPin size={10} /> {order.delivery_address.address}, {order.delivery_address.district}</Text>}
        </View>
        <View style={[styles.statePill, { backgroundColor: (STATE_COLOR[order.state] || Theme.primary) + '20' }]}>
          <Text style={{ color: STATE_COLOR[order.state] || Theme.primary, fontSize: 10, fontWeight: '800' }}>{t(`order.state.${order.state}`)}</Text>
        </View>
      </View>
      {primaryAction && (
        <TouchableOpacity onPress={primaryAction.onPress} style={[styles.acceptBtn, { backgroundColor: primaryAction.color }]}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{primaryAction.label}</Text>
        </TouchableOpacity>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  greet: { color: Theme.textMuted, fontSize: 13 },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  onlineCard: { padding: 16, marginBottom: 14 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 15, marginTop: 18, marginBottom: 10 },
  statePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  acceptBtn: { marginTop: 12, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
});
