import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Inbox, Pill, FlaskConical, Scan, CheckCircle2, X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';
import { LifecycleStepper, mapDomainToUniversal, StateLabel } from '@/src/components/LifecycleStepper';

/**
 * Provider unified inbox — combines incoming jobs from ALL service domains
 * (pharmacy broadcasts + lab/radiology bookings). Replaces per-service inboxes.
 */
export default function ProviderUnifiedInbox() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pharmacy' | 'lab' | 'radiology'>('all');
  const [actioning, setActioning] = useState<string>('');

  const load = useCallback(async () => {
    try {
      const [pharm, lab, rad] = await Promise.all([
        api.pharmacy.inbox().catch(() => []),
        api.labs2.providerInbox().catch(() => []),
        api.radiology2.providerInbox().catch(() => []),
      ]);
      const merged = [
        ...((pharm as any[]) || []).map((x: any) => ({ ...x, _kind: 'pharmacy', _id: x.id, _title: 'طلب صيدلية', _items: x.items || x.medications, _state: x.state || 'PHARMACY_BROADCAST' })),
        ...((lab as any[]) || []).map((x: any) => ({ ...x, _kind: 'lab', _id: x.id, _title: x.items?.[0]?.name_ar || 'تحليل', _items: x.items, _state: x.state })),
        ...((rad as any[]) || []).map((x: any) => ({ ...x, _kind: 'radiology', _id: x.id, _title: x.items?.[0]?.name_ar || 'أشعة', _items: x.items, _state: x.state })),
      ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setItems(merged);
    } catch {}
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { const i = setInterval(load, 12000); return () => clearInterval(i); }, [load]));

  const filtered = filter === 'all' ? items : items.filter(x => x._kind === filter);

  const accept = async (it: any) => {
    if (actioning) return; setActioning(it._id);
    try {
      if (it._kind === 'pharmacy') await api.pharmacy.acceptBroadcast(it._id);
      else if (it._kind === 'lab') await api.labs2.transition(it._id, 'CONFIRMED', 'provider_accepted');
      else if (it._kind === 'radiology') await api.put(`/radiology/bookings/${it._id}/state`, { state: 'CONFIRMED', note: 'provider_accepted' });
      load();
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setActioning(''); }
  };
  const reject = async (it: any) => {
    if (actioning) return;
    Alert.alert('رفض الطلب', 'هل تريد رفض هذا الطلب؟', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('act.confirm'), style: 'destructive', onPress: async () => {
        setActioning(it._id);
        try {
          if (it._kind === 'pharmacy') await api.pharmacy.rejectBroadcast(it._id, 'provider_rejected');
          else if (it._kind === 'lab') await api.labs2.transition(it._id, 'CANCELLED', 'provider_rejected');
          else if (it._kind === 'radiology') await api.put(`/radiology/bookings/${it._id}/state`, { state: 'CANCELLED', note: 'provider_rejected' });
          load();
        } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
        finally { setActioning(''); }
      } },
    ]);
  };

  const KIND_META: any = {
    pharmacy: { icon: Pill, color: Theme.primary, label: 'صيدلية' },
    lab: { icon: FlaskConical, color: Theme.success, label: 'تحاليل' },
    radiology: { icon: Scan, color: '#8B5CF6', label: 'أشعة' },
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>صندوق الوارد الموحد</Text>
          <Text style={styles.sub}>{items.length} طلب عبر جميع الخدمات</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 6, paddingVertical: 10 }}>
        {([['all', 'الكل'], ['pharmacy', 'صيدلية'], ['lab', 'تحاليل'], ['radiology', 'أشعة']] as const).map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k as any)} style={[styles.chip, filter === k && styles.chipActive]}>
            <Text style={[styles.chipTxt, filter === k && { color: '#fff' }]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : filtered.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <Inbox color={Theme.textMuted} size={40} />
            <Text style={{ color: Theme.textMuted, marginTop: 10 }}>لا توجد طلبات واردة</Text>
          </GlassCard>
        ) : filtered.map((it: any) => {
          const km = KIND_META[it._kind];
          const Icon = km.icon;
          const universal = mapDomainToUniversal(it._kind, it._state);
          const canAct = universal === 'REQUESTED' || universal === 'MATCHING' || universal === 'ASSIGNED';
          return (
            <GlassCard key={`${it._kind}-${it._id}`} style={{ padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: km.color }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.icBox, { backgroundColor: km.color + '22' }]}><Icon color={km.color} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{it._title}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{km.label} · #{String(it.tracking_id || it._id).slice(-6).toUpperCase()} · {it.total || it.subtotal || 0} ر.س</Text>
                  <View style={{ marginTop: 6, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {(it._items || []).slice(0, 3).map((ln: any, i: number) => (
                      <View key={i} style={styles.tag}><Text style={{ color: Theme.text, fontSize: 10, fontWeight: '900' }}>{ln.name_ar || ln.medicine_name_ar || ln.name}</Text></View>
                    ))}
                    {it.payment_method === 'insurance' && <View style={[styles.tag, { backgroundColor: Theme.accentSoft }]}><Text style={{ color: Theme.accent, fontSize: 10, fontWeight: '900' }}>تأمين</Text></View>}
                    {it.location_type === 'home' && <View style={[styles.tag, { backgroundColor: Theme.successSoft }]}><Text style={{ color: Theme.success, fontSize: 10, fontWeight: '900' }}>منزلية</Text></View>}
                  </View>
                </View>
                <StateLabel state={universal} />
              </View>
              <View style={{ marginTop: 8 }}><LifecycleStepper current={universal} compact /></View>
              {canAct && (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                  <TouchableOpacity onPress={() => accept(it)} disabled={!!actioning} style={[styles.actBtn, { backgroundColor: Theme.success, opacity: actioning === it._id ? 0.5 : 1 }]}>
                    {actioning === it._id ? <ActivityIndicator color="#fff" size="small" /> : <><CheckCircle2 color="#fff" size={14} /><Text style={styles.actTxt}>قبول</Text></>}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => reject(it)} disabled={!!actioning} style={[styles.actBtn, { backgroundColor: Theme.danger }]}>
                    <X color="#fff" size={14} /><Text style={styles.actTxt}>رفض</Text>
                  </TouchableOpacity>
                </View>
              )}
            </GlassCard>
          );
        })}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  tag: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: Theme.bgSoft },
  actBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: 10 },
  actTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
});
