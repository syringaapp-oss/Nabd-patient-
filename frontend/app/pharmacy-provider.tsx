import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogOut, Package, CheckCircle, X, Clock, Truck, Bell } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState, LoadingState } from '@/src/components/States';
import { Theme, STATE_COLOR } from '@/src/theme';
import { useApp } from '@/src/contexts/AppContext';
import { pharmacyApi } from '@/src/api/roles';
import { useRealtime } from '@/src/api/socket';
import { t, isRTL } from '@/src/i18n';

const TABS = [
  { key: 'incoming', icon: Bell, color: '#0EA5E9' },
  { key: 'preparing', icon: Clock, color: '#8B5CF6' },
  { key: 'ready', icon: Truck, color: '#F59E0B' },
  { key: 'completed', icon: CheckCircle, color: '#22C55E' },
];

export default function PharmacyHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useApp();
  const [tab, setTab] = useState<'incoming' | 'preparing' | 'ready' | 'completed'>('incoming');
  const [orders, setOrders] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [counts, setCounts] = useState({ incoming: 0, preparing: 0, ready: 0, completed: 0 });

  const load = async () => {
    setRefreshing(true);
    try {
      const map: any = pharmacyApi as any;
      const data = await map[tab]();
      setOrders(data || []);
      // Update all counts in parallel
      const [i, p, r, c] = await Promise.all([pharmacyApi.incoming(), pharmacyApi.preparing(), pharmacyApi.ready(), pharmacyApi.completed()]);
      setCounts({ incoming: i.length, preparing: p.length, ready: r.length, completed: c.length });
    } catch (e: any) { /* keep silent */ }
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tab]);

  useRealtime({ order_event: () => load(), notification: () => load() });

  const onAccept = async (id: string) => {
    try { await pharmacyApi.accept(id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onReject = (id: string) => {
    Alert.prompt ? Alert.prompt(t('pharmacy.reject_reason'), undefined, async (reason) => {
      try { await pharmacyApi.reject(id, reason || 'no-reason'); await load(); }
      catch (e: any) { Alert.alert(t('common.error'), e?.message); }
    }) : doReject(id);
  };
  const doReject = async (id: string) => {
    try { await pharmacyApi.reject(id, 'out-of-stock'); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onPreparing = async (id: string) => {
    try { await pharmacyApi.setPreparing(id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onReady = async (id: string) => {
    try { await pharmacyApi.setReady(id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), e?.message); }
  };
  const onLogout = async () => { await logout(); router.replace('/auth/login'); };

  return (
    <ScreenGradient>
      <View style={{ paddingTop: insets.top + 14, paddingHorizontal: 18 }}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('pharmacy.dashboard')}</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name}</Text>
          </View>
          <TouchableOpacity onPress={onLogout} style={styles.iconBtn}><LogOut color={Theme.danger} size={18} /></TouchableOpacity>
        </View>
        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }} style={{ marginBottom: 8 }}>
          {TABS.map((T) => {
            const Icon = T.icon;
            const isActive = tab === T.key;
            const count = (counts as any)[T.key] || 0;
            return (
              <TouchableOpacity key={T.key} onPress={() => setTab(T.key as any)} style={[styles.tabChip, { backgroundColor: isActive ? T.color : '#fff', borderColor: isActive ? T.color : Theme.borderSoft }]}>
                <Icon color={isActive ? '#fff' : T.color} size={14} />
                <Text style={{ color: isActive ? '#fff' : Theme.text, fontWeight: '800', fontSize: 12, marginHorizontal: 4 }}>{t(`pharmacy.tab.${T.key}`)}</Text>
                {count > 0 && <View style={[styles.badge, { backgroundColor: isActive ? '#fff' : T.color }]}><Text style={{ color: isActive ? T.color : '#fff', fontSize: 10, fontWeight: '900' }}>{count}</Text></View>}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
      {orders === null ? <LoadingState /> :
       orders.length === 0 ? <EmptyState icon="📦" title={t(`pharmacy.empty.${tab}`)} subtitle="" /> : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40, gap: 10 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
          {orders.map((o) => (
            <GlassCard key={o.id} style={{ padding: 14 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Package color={Theme.primary} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{t('orders.order_number', { n: String(o.id).substring(0, 6) })}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{o.items.length} دواء • {o.total} {t('common.currency')}</Text>
                  <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 2 }}>{o.patient_name} • {o.patient_phone}</Text>
                </View>
                <View style={[styles.statePill, { backgroundColor: (STATE_COLOR[o.state] || Theme.primary) + '20' }]}>
                  <Text style={{ color: STATE_COLOR[o.state] || Theme.primary, fontSize: 10, fontWeight: '800' }}>{t(`order.state.${o.state}`)}</Text>
                </View>
              </View>
              {/* Items list */}
              <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: Theme.borderSoft }}>
                {o.items.map((it: any, idx: number) => (
                  <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                    <Text style={{ color: Theme.text, fontSize: 12 }} numberOfLines={1}>{it.name_ar}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>x{it.qty}</Text>
                  </View>
                ))}
              </View>
              {/* Actions */}
              {tab === 'incoming' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <TouchableOpacity onPress={() => onReject(o.id)} style={[styles.actionBtn, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={14} /><Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 12, marginHorizontal: 4 }}>{t('common.cancel')}</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => onAccept(o.id)} style={[styles.actionBtn, { backgroundColor: Theme.accent, flex: 1 }]}><CheckCircle color="#fff" size={14} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 12, marginHorizontal: 4 }}>{t('pharmacy.accept')}</Text></TouchableOpacity>
                </View>
              )}
              {tab === 'preparing' && o.state === 'ACCEPTED' && (
                <TouchableOpacity onPress={() => onPreparing(o.id)} style={[styles.actionBtn, { backgroundColor: Theme.purple, marginTop: 12 }]}><Clock color="#fff" size={14} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 12, marginHorizontal: 4 }}>{t('pharmacy.mark_preparing')}</Text></TouchableOpacity>
              )}
              {tab === 'preparing' && o.state === 'PREPARING' && (
                <TouchableOpacity onPress={() => onReady(o.id)} style={[styles.actionBtn, { backgroundColor: Theme.warning, marginTop: 12 }]}><Truck color="#fff" size={14} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 12, marginHorizontal: 4 }}>{t('pharmacy.mark_ready')}</Text></TouchableOpacity>
              )}
            </GlassCard>
          ))}
        </ScrollView>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  greet: { color: Theme.textMuted, fontSize: 13 },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  tabChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  badge: { minWidth: 18, height: 18, borderRadius: 999, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  statePill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
});
