/**
 * Doctor — Dashboard.
 * Three rails: Incoming (pending), Today (accepted/in_progress for today), History.
 * Real source: api.providerRequests.list({ type: 'doctor' }) + api.prescriptions.doctorMine.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Stethoscope, Inbox, Clock, History, User as UserIcon, Calendar, CheckCircle2, XCircle, PlayCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

export default function DoctorDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [incoming, setIncoming] = useState<any[]>([]);
  const [today, setToday] = useState<any[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [pending, accepted, history] = await Promise.all([
        api.providerRequests.list({ type: 'doctor', status: 'pending' }).catch(() => ({ items: [] })),
        api.providerRequests.list({ type: 'doctor', status: 'accepted' }).catch(() => ({ items: [] })),
        api.prescriptions.doctorMine().catch(() => []),
      ]);
      setIncoming(Array.isArray((pending as any).items) ? (pending as any).items : (Array.isArray(pending) ? pending : []));
      const acceptedArr: any[] = Array.isArray((accepted as any).items) ? (accepted as any).items : (Array.isArray(accepted) ? accepted : []);
      const todayDate = new Date(); todayDate.setHours(0, 0, 0, 0);
      const tomorrow = new Date(todayDate.getTime() + 24 * 3600 * 1000);
      setToday(acceptedArr.filter((r) => { const d = new Date(r.scheduled_at || r.createdAt); return d >= todayDate && d < tomorrow; }));
      setHistoryCount(Array.isArray(history) ? history.length : 0);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const accept = async (id: string) => {
    setBusy(id);
    try { await api.providerRequests.accept(id); await load(); }
    catch (e) {}
    finally { setBusy(null); }
  };
  const reject = async (id: string) => {
    setBusy(id);
    try { await api.providerRequests.reject(id, { reason: 'declined_by_doctor' }); await load(); }
    catch (e) {}
    finally { setBusy(null); }
  };
  const startConsult = async (r: any) => {
    try { await api.providerRequests.start(r.id).catch(() => {}); }
    finally { router.push(`/(provider)/care/complete/${r.payload?.appointment_id || r.id}` as any); }
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={s.title}>لوحة الطبيب</Text><Text style={s.sub}>الاستشارات والمواعيد</Text></View>
        <Stethoscope color={Theme.primary} size={22} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} /> : (<>
          {/* KPIs */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <GlassCard style={s.kpi}><Inbox color={Theme.warning} size={18} /><Text style={s.kpiVal}>{incoming.length}</Text><Text style={s.kpiLbl}>طلبات جديدة</Text></GlassCard>
            <GlassCard style={s.kpi}><Clock color={Theme.primary} size={18} /><Text style={s.kpiVal}>{today.length}</Text><Text style={s.kpiLbl}>اليوم</Text></GlassCard>
            <TouchableOpacity onPress={() => router.push('/(provider)/care/history' as any)} style={{ flex: 1 }}>
              <GlassCard style={s.kpi}><History color={Theme.success} size={18} /><Text style={s.kpiVal}>{historyCount}</Text><Text style={s.kpiLbl}>السجل</Text></GlassCard>
            </TouchableOpacity>
          </View>

          {/* Incoming */}
          <Text style={s.sectTitle}>الاستشارات الواردة ({incoming.length})</Text>
          {incoming.length === 0 ? (
            <GlassCard style={s.empty}><Inbox color={Theme.textMuted} size={26} /><Text style={s.emptyTxt}>لا توجد استشارات جديدة الآن</Text></GlassCard>
          ) : incoming.map((r) => (
            <GlassCard key={r.id} style={s.row}>
              <View style={s.ic}><UserIcon color={Theme.primary} size={18} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{r.patient_name || 'مريض'}</Text>
                <Text style={s.rowSub} numberOfLines={1}>{r.summary_ar || r.payload?.notes || 'استشارة طبية'}</Text>
                <Text style={s.rowMeta}>{r.scheduled_at ? new Date(r.scheduled_at).toLocaleString('ar-SA', { hour: '2-digit', minute: '2-digit' }) : ''}{r.amount_total ? ` · ${r.amount_total} ر.س` : ''}</Text>
              </View>
              <View style={{ gap: 6 }}>
                <TouchableOpacity disabled={busy === r.id} onPress={() => accept(r.id)} style={[s.btnMini, { backgroundColor: Theme.successSoft }]}>{busy === r.id ? <ActivityIndicator size="small" color={Theme.success} /> : <CheckCircle2 color={Theme.success} size={16} />}</TouchableOpacity>
                <TouchableOpacity disabled={busy === r.id} onPress={() => reject(r.id)} style={[s.btnMini, { backgroundColor: Theme.dangerSoft }]}><XCircle color={Theme.danger} size={16} /></TouchableOpacity>
              </View>
            </GlassCard>
          ))}

          {/* Today */}
          <Text style={s.sectTitle}>مواعيد اليوم ({today.length})</Text>
          {today.length === 0 ? (
            <GlassCard style={s.empty}><Calendar color={Theme.textMuted} size={26} /><Text style={s.emptyTxt}>لا توجد مواعيد لليوم</Text></GlassCard>
          ) : today.map((r) => (
            <TouchableOpacity key={r.id} onPress={() => startConsult(r)} activeOpacity={0.85}>
              <GlassCard style={s.row}>
                <View style={[s.ic, { backgroundColor: Theme.successSoft }]}><Clock color={Theme.success} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{r.patient_name || 'مريض'}</Text>
                  <Text style={s.rowSub} numberOfLines={1}>{r.summary_ar || 'استشارة'}</Text>
                  <Text style={s.rowMeta}>{r.scheduled_at ? new Date(r.scheduled_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                </View>
                <View style={[s.btnMini, { backgroundColor: Theme.primary, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                  <PlayCircle color="#fff" size={14} />
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>ابدأ</Text>
                </View>
              </GlassCard>
            </TouchableOpacity>
          ))}
        </>)}
      </ScrollView>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  kpi: { flex: 1, padding: 12, alignItems: 'center', gap: 4 } as any,
  kpiVal: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  kpiLbl: { color: Theme.textMuted, fontSize: 10 },
  sectTitle: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 20, marginBottom: 8 },
  empty: { padding: 24, alignItems: 'center', gap: 6 } as any,
  emptyTxt: { color: Theme.textMuted, fontSize: 12 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 } as any,
  ic: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  rowSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  rowMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 4 },
  btnMini: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
