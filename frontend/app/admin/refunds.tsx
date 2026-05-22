/**
 * Admin — Refund Queue.
 * Lists requested refunds. Admin can approve / reject with note.
 * Real backend: api.adminRefunds.list/decide.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, TextInput, Modal } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, RotateCcw, Check, X, Wallet, Filter, User as UserIcon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const KIND_LBL: Record<string, string> = { pharmacy: 'صيدلية', lab: 'مختبر', radiology: 'أشعة', nursing: 'رعاية منزلية', care: 'استشارة' };
const STATUS_LBL: Record<string, string> = { requested: 'معلق', approved: 'معتمد', rejected: 'مرفوض' };

export default function AdminRefunds() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'requested' | 'approved' | 'rejected' | 'all'>('requested');
  const [acting, setActing] = useState<any | null>(null);
  const [actionKind, setActionKind] = useState<'approved' | 'rejected'>('approved');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.adminRefunds.list().catch(() => []);
      setRows(Array.isArray(d) ? d : []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const decide = async () => {
    if (!acting) return;
    if (actionKind === 'rejected' && !note.trim()) { Alert.alert('السبب إجباري للرفض'); return; }
    setBusy(true);
    try {
      await api.adminRefunds.decide(acting.id, { decision: actionKind, note: note.trim() || undefined, amount: amount ? parseFloat(amount) : undefined });
      setActing(null); setNote(''); setAmount(''); await load();
      Alert.alert('تم', actionKind === 'approved' ? 'تم اعتماد الاسترداد' : 'تم رفض طلب الاسترداد');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(false); }
  };

  const filtered = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={s.title}>طابور الاسترداد</Text><Text style={s.sub}>{filtered.length} طلب</Text></View>
        <RotateCcw color={Theme.primary} size={20} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 6 }}>
        {(['requested', 'approved', 'rejected', 'all'] as const).map((f) => (
          <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[s.chip, filter === f && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
            <Text style={[s.chipTxt, filter === f && { color: '#fff' }]}>{f === 'all' ? 'الكل' : STATUS_LBL[f]}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
          {filtered.length === 0 ? (
            <GlassCard style={{ padding: 28, alignItems: 'center', gap: 8 }}>
              <Wallet color={Theme.textMuted} size={28} />
              <Text style={{ color: Theme.textMuted }}>لا توجد طلبات في هذه الحالة</Text>
            </GlassCard>
          ) : filtered.map((r) => (
            <GlassCard key={r.id} style={s.row}>
              <View style={s.ic}><RotateCcw color={Theme.warning} size={18} /></View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={s.diag}>{KIND_LBL[r.booking_kind] || r.booking_kind}</Text>
                  <Text style={s.meta}>#{String(r.booking_id || '').slice(0, 8).toUpperCase()}</Text>
                </View>
                <Text style={s.reason} numberOfLines={2}>{r.reason}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <UserIcon color={Theme.textMuted} size={11} />
                  <Text style={s.meta}>{String(r.patient_id || '').slice(0, 8).toUpperCase()}</Text>
                  <Text style={s.meta}>{r.amount ? `${r.amount} ر.س` : 'بدون مبلغ'}</Text>
                  <Text style={s.meta}>{r.createdAt ? new Date(r.createdAt).toLocaleDateString('ar-SA') : ''}</Text>
                </View>
                {r.admin_note && <Text style={[s.reason, { color: Theme.textMuted, fontStyle: 'italic' }]}>ملاحظة الإدارة: {r.admin_note}</Text>}
              </View>
              {r.status === 'requested' ? (
                <View style={{ gap: 4 }}>
                  <TouchableOpacity onPress={() => { setActing(r); setActionKind('approved'); setAmount(String(r.amount || '')); }} style={[s.actMini, { backgroundColor: Theme.successSoft }]}><Check color={Theme.success} size={16} /></TouchableOpacity>
                  <TouchableOpacity onPress={() => { setActing(r); setActionKind('rejected'); }} style={[s.actMini, { backgroundColor: Theme.dangerSoft }]}><X color={Theme.danger} size={16} /></TouchableOpacity>
                </View>
              ) : (
                <View style={[s.badge, { backgroundColor: r.status === 'approved' ? Theme.successSoft : Theme.dangerSoft }]}>
                  <Text style={{ color: r.status === 'approved' ? Theme.success : Theme.danger, fontSize: 10, fontWeight: '900' }}>{STATUS_LBL[r.status]}</Text>
                </View>
              )}
            </GlassCard>
          ))}
        </ScrollView>
      )}
      <Modal transparent visible={!!acting} animationType="slide" onRequestClose={() => setActing(null)}>
        <View style={ms.ov}>
          <View style={ms.card}>
            <Text style={ms.title}>{actionKind === 'approved' ? 'اعتماد استرداد' : 'رفض استرداد'}</Text>
            <Text style={ms.sub}>{acting?.reason}</Text>
            {actionKind === 'approved' && (<>
              <Text style={ms.lbl}>المبلغ (ر.س)</Text>
              <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={ms.input} />
            </>)}
            <Text style={ms.lbl}>ملاحظة {actionKind === 'rejected' && '*'}</Text>
            <TextInput value={note} onChangeText={setNote} multiline style={[ms.input, { minHeight: 70 }]} placeholderTextColor={Theme.textSubtle} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={() => { setActing(null); setNote(''); }} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity onPress={decide} disabled={busy} style={[ms.btn, { backgroundColor: actionKind === 'approved' ? Theme.success : Theme.danger, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>{actionKind === 'approved' ? 'اعتمد' : 'رفض'}</Text>}</TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 17 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'center' } as any,
  ic: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.warningSoft, alignItems: 'center', justifyContent: 'center' },
  diag: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  meta: { color: Theme.textMuted, fontSize: 10 },
  reason: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  actMini: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 4 },
  sub: { color: Theme.textMuted, fontSize: 12, marginBottom: 10 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
