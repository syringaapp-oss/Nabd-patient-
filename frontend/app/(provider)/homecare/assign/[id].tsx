/**
 * Home Care — Assign Staff to a request.
 * Lists hospital staff (api.hospitalStaff.list), filters by role nurse/doctor,
 * then assigns via api.providerRequests.assignStaff(id, { staff_id, notes }).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, UserCheck, User as UserIcon, Check, AlertCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

export default function AssignStaff() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [staff, setStaff] = useState<any[]>([]);
  const [req, setReq] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, list] = await Promise.all([
        api.providerRequests.detail(String(id)).catch((e) => { throw e; }),
        api.hospitalStaff.list().catch(() => []),
      ]);
      setReq(r);
      const arr: any[] = Array.isArray(list) ? list : [];
      setStaff(arr.filter((u) => !u.suspended && ['nurse', 'doctor'].includes(u.role)));
      setSelectedId((r as any)?.assigned_staff_id || null);
    } catch (e: any) { setError(e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!selectedId) { Alert.alert('تنبيه', 'يرجى اختيار موظف من القائمة'); return; }
    setSaving(true);
    try {
      await api.providerRequests.assignStaff(String(id), { staff_id: selectedId, notes: notes.trim() || undefined });
      Alert.alert('تم', 'تم تعيين الموظف بنجاح.', [{ text: 'تم', onPress: () => router.back() }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSaving(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>تعيين موظف</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 100 }}>
        {error ? (
          <GlassCard style={s.errCard}><AlertCircle color={Theme.danger} size={26} /><Text style={s.errTxt}>{error}</Text></GlassCard>
        ) : (<>
          {req && (
            <GlassCard style={s.reqCard}>
              <Text style={s.reqTitle}>طلب رعاية منزلية #{String(req.id).slice(0, 8).toUpperCase()}</Text>
              <Text style={s.reqMeta}>{req.patient_name || 'مريض'} · {req.summary_ar || req.type}</Text>
              <Text style={s.reqMeta}>{req.scheduled_at ? new Date(req.scheduled_at).toLocaleString('ar-SA') : ''}</Text>
            </GlassCard>
          )}
          <Text style={s.sectionTitle}>اختر الموظف ({staff.length} متاح)</Text>
          {staff.length === 0 ? (
            <GlassCard style={{ padding: 24, alignItems: 'center', gap: 8 }}>
              <UserIcon color={Theme.textMuted} size={26} />
              <Text style={{ color: Theme.textMuted, fontSize: 12 }}>لا يوجد موظفون مسجلون. أضف ممرضين/أطباء من "فريق العمل".</Text>
              <TouchableOpacity onPress={() => router.push('/(provider)/staff' as any)} style={{ marginTop: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: Theme.primary }}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>+ إضافة موظف</Text></TouchableOpacity>
            </GlassCard>
          ) : staff.map((u) => {
            const on = selectedId === u.id;
            return (
              <TouchableOpacity key={u.id} onPress={() => setSelectedId(u.id)} activeOpacity={0.85}>
                <GlassCard style={[s.row, on && { borderColor: Theme.primary, borderWidth: 1.5 }]}>
                  <View style={[s.avatar, on && { backgroundColor: Theme.primary }]}><Text style={{ color: on ? '#fff' : Theme.primary, fontWeight: '900' }}>{(u.full_name || '?')[0]}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{u.full_name}</Text>
                    <Text style={s.sub}>{u.role === 'nurse' ? 'ممرّض' : 'طبيب'}{u.specialty ? ` · ${u.specialty}` : ''}{u.department ? ` · ${u.department}` : ''}</Text>
                    <Text style={s.phone}>{u.phone}</Text>
                  </View>
                  {on && <View style={s.checkIc}><Check color="#fff" size={16} /></View>}
                </GlassCard>
              </TouchableOpacity>
            );
          })}
          <Text style={s.sectionTitle}>ملاحظات (اختياري)</Text>
          <TextInput value={notes} onChangeText={setNotes} multiline placeholder="ملاحظات للموظف..." placeholderTextColor={Theme.textSubtle} style={s.notesInput} textAlignVertical="top" />
        </>)}
      </ScrollView>
      <View style={[s.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity disabled={saving || !selectedId} onPress={save} style={[s.saveBtn, { opacity: !selectedId ? 0.5 : 1 }]}>
          {saving ? <ActivityIndicator color="#fff" /> : (<><UserCheck color="#fff" size={16} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>تعيين</Text></>)}
        </TouchableOpacity>
      </View>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  errCard: { padding: 24, alignItems: 'center', gap: 8 } as any,
  errTxt: { color: Theme.danger, fontWeight: '900', textAlign: 'center' },
  reqCard: { padding: 14, borderLeftWidth: 4, borderLeftColor: Theme.primary } as any,
  reqTitle: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  reqMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 13, marginTop: 16, marginBottom: 8 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.primary, fontSize: 11, marginTop: 2 },
  phone: { color: Theme.textMuted, fontSize: 11, marginTop: 1 },
  checkIc: { width: 28, height: 28, borderRadius: 14, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
  notesInput: { minHeight: 80, backgroundColor: Theme.surface, borderRadius: 10, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, backgroundColor: Theme.primary },
});
