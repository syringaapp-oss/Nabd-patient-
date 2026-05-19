import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Alert, Linking } from 'react-native';
import { useRouter, Stack, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Phone, MessageSquare, MapPin, Calendar, RotateCcw, X, FileText, User } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';
import { LifecycleStepper, mapDomainToUniversal } from '@/src/components/LifecycleStepper';

/**
 * Unified tracking screen — ANY booking (pharmacy/lab/radiology) renders
 * here with the same lifecycle visualization, same actions, same audit.
 */
export default function UnifiedTracking() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { kind = 'lab', id = '' } = useLocalSearchParams<{ kind: string; id: string }>();
  const [entity, setEntity] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const r: any = await api.unifiedBookings.one(kind, id); setEntity(r); }
    catch { setEntity(null); }
    finally { setLoading(false); }
  }, [kind, id]);
  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { const i = setInterval(load, 8000); return () => clearInterval(i); }, [load]));

  if (loading) return <ScreenGradient><View style={styles.center}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;
  if (!entity) return <ScreenGradient><View style={styles.center}><Text style={{ color: Theme.danger }}>{t('err.not_found')}</Text></View></ScreenGradient>;

  const universal = mapDomainToUniversal(kind as string, entity.state);
  const isCancelled = universal === 'CANCELLED';
  const isCompleted = universal === 'COMPLETED';
  const canCancel = !isCancelled && !isCompleted;
  const canReschedule = (kind === 'lab' || kind === 'radiology') && (universal === 'ASSIGNED' || universal === 'CONFIRMED');

  const cancel = () => {
    Alert.alert('إلغاء', 'هل تريد إلغاء الحجز؟', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('act.confirm'), style: 'destructive', onPress: async () => {
        try { await api.unifiedBookings.cancel(kind as string, id as string, 'patient_cancel'); load(); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };
  const reschedule = () => {
    const next = new Date(Date.now() + 86400000).toISOString();
    Alert.alert('إعادة جدولة', 'إلى الغد بنفس الوقت؟', [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('act.confirm'), onPress: async () => {
        try { await api.unifiedBookings.reschedule(kind as string, id as string, next, 'patient'); load(); Alert.alert(t('act.updated'), ''); }
        catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
      } },
    ]);
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>تتبع الحجز</Text>
          <Text style={styles.sub}>#{String(entity.tracking_id || entity.id).slice(-8).toUpperCase()} · {kind}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        <GlassCard style={{ padding: 16, marginBottom: 14 }}>
          <LifecycleStepper current={universal} cancelled={isCancelled} />
          <Text style={{ color: Theme.textMuted, fontSize: 11, textAlign: 'center', marginTop: 8 }}>الحالة الفعلية: {entity.state}</Text>
        </GlassCard>

        <GlassCard style={{ padding: 14, marginBottom: 10 }}>
          <Text style={styles.section}>تفاصيل</Text>
          {(entity.items || []).map((it: any, i: number) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
              <Text style={{ color: Theme.text, fontSize: 12 }}>{it.name_ar || it.medicine_name_ar || it.name}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{it.qty || 1} × {it.price || 0} ر.س</Text>
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderColor: Theme.borderSoft }}>
            <Text style={{ color: Theme.text, fontWeight: '900' }}>الإجمالي</Text>
            <Text style={{ color: Theme.primary, fontWeight: '900' }}>{entity.total || entity.subtotal || 0} ر.س</Text>
          </View>
          {entity.scheduled_at && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}><Calendar color={Theme.textMuted} size={12} /><Text style={{ color: Theme.textMuted, fontSize: 12 }}>{new Date(entity.scheduled_at).toLocaleString('ar-SA')}</Text></View>}
          {entity.location_type && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}><MapPin color={Theme.textMuted} size={12} /><Text style={{ color: Theme.textMuted, fontSize: 12 }}>{entity.location_type === 'home' ? 'زيارة منزلية' : 'في المركز'}</Text></View>}
          {entity.payment_method && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}><Text style={{ color: Theme.textMuted, fontSize: 12 }}>💳 {entity.payment_method === 'insurance' ? `تأمين · ${entity.insurance_provider || ''} · ${entity.insurance_status || 'pending'}` : 'نقد'}</Text></View>}
        </GlassCard>

        {(entity.state_history || []).length > 0 && (
          <GlassCard style={{ padding: 14, marginBottom: 10 }}>
            <Text style={styles.section}>الخط الزمني</Text>
            {(entity.state_history || []).map((h: any, i: number) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Theme.primary }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontSize: 11, fontWeight: '900' }}>{h.from} → {h.to}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{new Date(h.at).toLocaleString('ar-SA')} · {h.by_role || '—'}</Text>
                  {h.note && <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{h.note}</Text>}
                </View>
              </View>
            ))}
          </GlassCard>
        )}

        {(canCancel || canReschedule) && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {canReschedule && <TouchableOpacity onPress={reschedule} style={[styles.bigBtn, { backgroundColor: Theme.primary }]}><RotateCcw color="#fff" size={16} /><Text style={styles.bigBtnTxt}>إعادة جدولة</Text></TouchableOpacity>}
            {canCancel && <TouchableOpacity onPress={cancel} style={[styles.bigBtn, { backgroundColor: Theme.danger }]}><X color="#fff" size={16} /><Text style={styles.bigBtnTxt}>إلغاء</Text></TouchableOpacity>}
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 13, marginBottom: 8 },
  bigBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  bigBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
