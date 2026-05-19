/**
 * Admin Provider Approval & Management Screen.
 * Lists pending/active providers with approve/reject/suspend actions.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, FlatList, Alert, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, CheckCircle2, XCircle, Pause, Building2, Search } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

const TABS = [
  { key: 'pending_review', label: 'بانتظار الاعتماد' },
  { key: 'active', label: 'معتمد' },
  { key: 'suspended', label: 'موقوف' },
  { key: 'rejected', label: 'مرفوض' },
];

export default function AdminProviders() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('pending_review');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectFor, setRejectFor] = useState<any | null>(null);
  const [suspendFor, setSuspendFor] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const params: any = tab === 'pending_review' ? { status: 'pending_review' } : { status: tab };
      if (search.trim()) params.search = search.trim();
      const d: any = await api.providers.admin.all(params);
      setItems(Array.isArray(d) ? d : []);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [tab, search]);
  useEffect(() => { load(); }, [load]);

  const approve = async (p: any) => {
    setBusyId(p.id);
    try { await api.providers.admin.approve(p.id); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الاعتماد'); }
    finally { setBusyId(null); }
  };
  const seedDemo = async () => {
    try { const r: any = await api.providers.admin.seed(); Alert.alert('تم', `تم إضافة ${r.inserted || 0} مزوداً تجريبياً`); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>إدارة المزودين</Text>
        <TouchableOpacity onPress={seedDemo} style={[s.iconBtn, { backgroundColor: Theme.primary }]}><Building2 color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}>
        {TABS.map((t) => (
          <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={[s.tab, tab === t.key && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
            <Text style={[s.tabTxt, { color: tab === t.key ? '#fff' : Theme.text }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 14, marginVertical: 8, backgroundColor: Theme.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: Theme.borderSoft }}>
        <Search color={Theme.textMuted} size={15} />
        <TextInput value={search} onChangeText={setSearch} placeholder="ابحث بالاسم" placeholderTextColor={Theme.textSubtle} style={{ flex: 1, color: Theme.text, fontSize: 12 }} />
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 30, alignItems: 'center', gap: 8 }}>
              <Building2 color={Theme.textMuted} size={28} />
              <Text style={{ color: Theme.textMuted }}>لا توجد بيانات</Text>
            </GlassCard>
          }
          renderItem={({ item }) => (
            <GlassCard style={s.card}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={s.cardIc}><Building2 color={Theme.primary} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{item.name_ar || item.brand_name || item.legal_name || item.id?.slice(0, 8)}</Text>
                  <Text style={s.sub}>{item.type || item.provider_type} · {item.city || '-'}</Text>
                  <Text style={s.sub}>رخصة: {item.license_number || '-'} {item.license_verified ? '✓' : ''}</Text>
                  {!!item.rating && <Text style={s.sub}>تقييم: {Number(item.rating).toFixed(1)} ({item.reviews_count || 0})</Text>}
                </View>
                <View style={[s.statePill, { backgroundColor: stateColor(item.status).bg }]}>
                  <Text style={[s.stateTxt, { color: stateColor(item.status).fg }]}>{item.status}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                {item.status === 'pending_review' && (
                  <>
                    <TouchableOpacity disabled={busyId === item.id} onPress={() => approve(item)} style={[s.btn, { backgroundColor: Theme.success, flex: 1 }]}>
                      {busyId === item.id ? <ActivityIndicator color="#fff" /> : <><CheckCircle2 color="#fff" size={14} /><Text style={s.btnTxt}>اعتماد</Text></>}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setRejectFor(item)} style={[s.btn, { backgroundColor: Theme.dangerSoft, flex: 1 }]}>
                      <XCircle color={Theme.danger} size={14} /><Text style={[s.btnTxt, { color: Theme.danger }]}>رفض</Text>
                    </TouchableOpacity>
                  </>
                )}
                {item.status === 'active' && (
                  <TouchableOpacity onPress={() => setSuspendFor(item)} style={[s.btn, { backgroundColor: 'rgba(245,158,11,0.18)', flex: 1 }]}>
                    <Pause color={Theme.warning} size={14} /><Text style={[s.btnTxt, { color: Theme.warning }]}>إيقاف</Text>
                  </TouchableOpacity>
                )}
                {item.status === 'suspended' && (
                  <TouchableOpacity onPress={() => approve(item)} style={[s.btn, { backgroundColor: Theme.success, flex: 1 }]}>
                    <CheckCircle2 color="#fff" size={14} /><Text style={s.btnTxt}>إعادة تفعيل</Text>
                  </TouchableOpacity>
                )}
              </View>
            </GlassCard>
          )}
        />
      )}

      {!!rejectFor && <ReasonModal title="سبب الرفض" onClose={() => setRejectFor(null)} onSubmit={async (reason) => { try { await api.providers.admin.reject(rejectFor.id, reason); setRejectFor(null); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message); } }} />}
      {!!suspendFor && <ReasonModal title="سبب الإيقاف" onClose={() => setSuspendFor(null)} onSubmit={async (reason) => { try { await api.providers.admin.suspend(suspendFor.id, reason); setSuspendFor(null); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message); } }} />}
    </ScreenGradient>
  );
}

function ReasonModal({ title, onClose, onSubmit }: { title: string; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <View style={ms.card}>
          <Text style={ms.title}>{title}</Text>
          <TextInput value={reason} onChangeText={setReason} placeholder="اكتب السبب" placeholderTextColor={Theme.textSubtle} multiline style={[ms.input, { height: 80, textAlignVertical: 'top' }]} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity disabled={busy || !reason.trim()} onPress={async () => { setBusy(true); await onSubmit(reason.trim()); setBusy(false); }} style={[ms.btn, { backgroundColor: Theme.primary, flex: 1.5, opacity: reason.trim() ? 1 : 0.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>تأكيد</Text>}</TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function stateColor(s?: string) {
  if (s === 'active') return { bg: Theme.successSoft, fg: Theme.success };
  if (s === 'suspended') return { bg: 'rgba(245,158,11,0.15)', fg: Theme.warning };
  if (s === 'rejected') return { bg: Theme.dangerSoft, fg: Theme.danger };
  return { bg: Theme.primarySoft, fg: Theme.primary };
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabTxt: { fontSize: 12, fontWeight: '800' },
  card: { padding: 12, marginBottom: 8 } as any,
  cardIc: { width: 38, height: 38, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  statePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' },
  stateTxt: { fontSize: 10, fontWeight: '900' },
  btn: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', padding: 10, borderRadius: 10 },
  btnTxt: { color: '#fff', fontSize: 11, fontWeight: '900' },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 10 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
