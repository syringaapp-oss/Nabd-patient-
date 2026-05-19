import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { api } from '../../src/api/client';
import { t, tError } from '../../src/utils/i18n';

const STATE_COLORS: Record<string, string> = {
  REQUESTED: '#6b7280', MATCHING: '#f59e0b', ASSIGNED: '#3b82f6',
  CONFIRMED: '#10b981', IN_PROGRESS: '#0ea5e9', COMPLETED: '#16a34a', CANCELLED: '#ef4444',
};
const KIND_LABELS: Record<string, string> = {
  pharmacy: 'صيدلية', lab: 'تحاليل', radiology: 'أشعة', nursing: 'رعاية', consultation: 'استشارة',
};

/**
 * Unified Provider Jobs inbox — replaces all domain-specific provider screens.
 * Single screen for pharmacy / lab / radiology / nursing / doctor providers.
 */
export default function ProviderJobs() {
  const router = useRouter();
  const [tab, setTab] = useState<'incoming' | 'active' | 'completed'>('incoming');
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const list = await api.providerJobs.queue(tab); setJobs(Array.isArray(list) ? list : []); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  const act = async (kind: string, id: string, action: 'accept' | 'reject' | 'start' | 'complete') => {
    try { await (api.providerJobs as any)[action](kind, id); await load(); }
    catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
  };

  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ title: 'مهامي' }} />
      <View style={s.tabs}>
        {(['incoming', 'active', 'completed'] as const).map(k => (
          <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabActive]} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && s.tabTextActive]}>{k === 'incoming' ? 'واردة' : k === 'active' ? 'نشطة' : 'منجزة'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <ActivityIndicator size="large" style={{ marginTop: 24 }} /> : (
        <ScrollView contentContainerStyle={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {jobs.length === 0 && <Text style={s.empty}>لا توجد مهام في هذه الحالة.</Text>}
          {jobs.map(j => (
            <View key={`${j.kind}-${j.id}`} style={s.jobCard}>
              <View style={s.jobHeader}>
                <Text style={s.jobKind}>{KIND_LABELS[j.kind] || j.kind}</Text>
                <View style={[s.pill, { backgroundColor: STATE_COLORS[j.universal_state] || '#6b7280' }]}>
                  <Text style={s.pillText}>{j.universal_state}</Text>
                </View>
              </View>
              <Text style={s.jobTitle}>{j.title_ar}</Text>
              <Text style={s.muted}>#{j.tracking_id} · {Math.round(j.total || 0)} ر.س</Text>
              {!!j.scheduled_at && <Text style={s.muted}>الموعد: {new Date(j.scheduled_at).toLocaleString('ar')}</Text>}
              <View style={s.actions}>
                {tab === 'incoming' && (
                  <>
                    <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'accept')}><Text style={s.btnText}>قبول</Text></TouchableOpacity>
                    <TouchableOpacity style={[s.btn, s.btnDanger]} onPress={() => act(j.kind, j.id, 'reject')}><Text style={s.btnText}>رفض</Text></TouchableOpacity>
                  </>
                )}
                {tab === 'active' && j.universal_state === 'CONFIRMED' && (
                  <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'start')}><Text style={s.btnText}>بدء التنفيذ</Text></TouchableOpacity>
                )}
                {tab === 'active' && j.universal_state === 'IN_PROGRESS' && (
                  <TouchableOpacity style={[s.btn, s.btnPrimary]} onPress={() => act(j.kind, j.id, 'complete')}><Text style={s.btnText}>إنهاء</Text></TouchableOpacity>
                )}
                <TouchableOpacity style={[s.btn, s.btnNeutral]} onPress={() => router.push(`/tracking/${j.kind}/${j.id}` as any)}>
                  <Text style={s.btnText}>تفاصيل</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e7eb' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderColor: '#0ea5e9' },
  tabText: { color: '#6b7280', fontWeight: '600' },
  tabTextActive: { color: '#0ea5e9' },
  scroll: { padding: 14, gap: 10 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 30 },
  jobCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e5e7eb', gap: 6 },
  jobHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  jobKind: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  jobTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  muted: { fontSize: 12, color: '#6b7280' },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#10b981' },
  btnDanger: { backgroundColor: '#ef4444' },
  btnNeutral: { backgroundColor: '#6b7280' },
  btnText: { color: '#fff', fontWeight: '700' },
});
