/**
 * Hospital / Clinic Staff management
 * Visible only to hospital provider accounts. Lists sub-users with add/edit/suspend/delete actions.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, UserPlus, Pause, Play, Trash2, Key, Users } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

const ROLE_LABEL: Record<string, string> = { doctor: 'طبيب', lab: 'فني مختبر', radiology: 'فني أشعة', nurse: 'ممرّض', pharmacy: 'صيدلي' };

export default function HospitalStaff() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setError(null); const d: any = await api.hospitalStaff.list(); setList(Array.isArray(d) ? d : []); }
    catch (e: any) { setError(e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const suspend = async (id: string, currently: boolean) => {
    try { await api.hospitalStaff.suspend(id, !currently); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
  };
  const remove = (id: string) => Alert.alert('حذف الموظف', 'هل أنت متأكد؟', [
    { text: 'إلغاء' },
    { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.hospitalStaff.remove(id); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); } } },
  ]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>فريق العمل</Text>
        <TouchableOpacity onPress={() => setOpen(true)} style={[s.iconBtn, { backgroundColor: Theme.primary }]}><UserPlus color="#fff" size={18} /></TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : error ? (
        <View style={{ padding: 20 }}>
          <GlassCard style={{ padding: 24, alignItems: 'center', gap: 8 }}>
            <Users color={Theme.danger} size={32} />
            <Text style={{ color: Theme.danger, fontWeight: '900', fontSize: 13 }}>{error}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11 }}>هذه الصفحة متاحة فقط لحسابات المستشفيات/العيادات</Text>
          </GlassCard>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
          {list.length === 0 ? (
            <GlassCard style={{ padding: 28, alignItems: 'center', gap: 8 }}>
              <Users color={Theme.textMuted} size={32} />
              <Text style={{ color: Theme.textMuted }}>لا يوجد موظفون بعد</Text>
              <TouchableOpacity onPress={() => setOpen(true)} style={{ marginTop: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.primary }}><Text style={{ color: '#fff', fontWeight: '900' }}>+ إضافة موظف</Text></TouchableOpacity>
            </GlassCard>
          ) : list.map((u: any) => (
            <GlassCard key={u.id} style={[s.row, u.suspended && { opacity: 0.55 }]}>
              <View style={s.avatar}><Text style={{ color: Theme.primary, fontWeight: '900' }}>{(u.full_name || '?')[0]}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{u.full_name}</Text>
                <Text style={s.sub}>{ROLE_LABEL[u.role] || u.role}{u.department ? ` · ${u.department}` : ''}</Text>
                <Text style={s.phone}>{u.phone}</Text>
                {u.suspended && <Text style={{ color: Theme.danger, fontSize: 10, fontWeight: '900', marginTop: 3 }}>موقوف</Text>}
              </View>
              <View style={{ gap: 6 }}>
                <TouchableOpacity onPress={() => suspend(u.id, !!u.suspended)} style={[s.actMini, { backgroundColor: u.suspended ? Theme.successSoft : 'rgba(245,158,11,0.15)' }]}>{u.suspended ? <Play color={Theme.success} size={14} /> : <Pause color={Theme.warning} size={14} />}</TouchableOpacity>
                <TouchableOpacity onPress={() => remove(u.id)} style={[s.actMini, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
              </View>
            </GlassCard>
          ))}
        </ScrollView>
      )}

      {open && <CreateStaffModal onClose={() => setOpen(false)} onSaved={async () => { setOpen(false); await load(); }} />}
    </ScreenGradient>
  );
}

function CreateStaffModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [full_name, setName] = useState('');
  const [phone, setPhone] = useState('+966');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [staff_role, setRole] = useState('doctor');
  const [department, setDepartment] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [degree, setDegree] = useState('');
  const [years_experience, setYears] = useState('');
  const [license_number, setLicense] = useState('');
  const [consultation_fee, setFee] = useState('');
  const [busy, setBusy] = useState(false);
  const isDoctor = staff_role === 'doctor';
  const save = async () => {
    if (!full_name.trim() || !phone.trim() || !password) { Alert.alert('خطأ', 'الاسم والجوال وكلمة المرور إجبارية'); return; }
    if (password.length < 6) { Alert.alert('خطأ', 'كلمة المرور أقل من 6 أحرف'); return; }
    if (isDoctor && !specialty.trim()) { Alert.alert('خطأ', 'التخصص إجباري للأطباء'); return; }
    setBusy(true);
    try {
      const body: any = { full_name: full_name.trim(), phone: phone.trim(), email: email.trim() || undefined, password, staff_role, department: department.trim() || undefined };
      if (isDoctor) {
        body.specialty = specialty.trim();
        body.degree = degree.trim() || undefined;
        body.years_experience = years_experience ? parseInt(years_experience, 10) : undefined;
        body.license_number = license_number.trim() || undefined;
        body.consultation_fee = consultation_fee ? parseFloat(consultation_fee) : undefined;
      }
      await api.hospitalStaff.create(body);
      onSaved();
    }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الحفظ'); }
    finally { setBusy(false); }
  };
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <View style={ms.card}>
            <Text style={ms.title}>إضافة موظف جديد</Text>
            <Text style={ms.lbl}>الدور</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
              {Object.keys(ROLE_LABEL).map((r) => (
                <TouchableOpacity key={r} onPress={() => setRole(r)} style={[ms.chip, staff_role === r && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
                  <Text style={[ms.chipTxt, staff_role === r && { color: '#fff' }]}>{ROLE_LABEL[r]}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={ms.lbl}>الاسم *</Text>
            <TextInput value={full_name} onChangeText={setName} style={ms.input} placeholderTextColor={Theme.textSubtle} />
            <Text style={ms.lbl}>الجوال *</Text>
            <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={ms.input} placeholderTextColor={Theme.textSubtle} />
            <Text style={ms.lbl}>البريد الإلكتروني</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={ms.input} placeholderTextColor={Theme.textSubtle} />
            <Text style={ms.lbl}>كلمة المرور *</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry style={ms.input} placeholderTextColor={Theme.textSubtle} />
            <Text style={ms.lbl}>القسم</Text>
            <TextInput value={department} onChangeText={setDepartment} placeholder="مثال: جراحة" placeholderTextColor={Theme.textSubtle} style={ms.input} />
            {isDoctor && (<>
              <Text style={[ms.lbl, { color: Theme.primary, fontWeight: '900' }]}>بيانات الطبيب</Text>
              <Text style={ms.lbl}>التخصص *</Text>
              <TextInput value={specialty} onChangeText={setSpecialty} placeholder="مثال: قلب / جراحة عامة / أطفال" placeholderTextColor={Theme.textSubtle} style={ms.input} />
              <Text style={ms.lbl}>الدرجة العلمية</Text>
              <TextInput value={degree} onChangeText={setDegree} placeholder="استشاري / أخصائي / مقيم" placeholderTextColor={Theme.textSubtle} style={ms.input} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={ms.lbl}>سنوات الخبرة</Text>
                  <TextInput value={years_experience} onChangeText={setYears} keyboardType="number-pad" placeholder="10" placeholderTextColor={Theme.textSubtle} style={ms.input} />
                </View>
                <View style={{ flex: 1.5 }}>
                  <Text style={ms.lbl}>رقم الترخيص</Text>
                  <TextInput value={license_number} onChangeText={setLicense} placeholder="HRSD-xxxxx" placeholderTextColor={Theme.textSubtle} style={ms.input} />
                </View>
              </View>
              <Text style={ms.lbl}>سعر الاستشارة (ر.س)</Text>
              <TextInput value={consultation_fee} onChangeText={setFee} keyboardType="decimal-pad" placeholder="180" placeholderTextColor={Theme.textSubtle} style={ms.input} />
            </>)}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
              <TouchableOpacity onPress={save} disabled={busy} style={[ms.btn, { backgroundColor: Theme.primary, flex: 1.5 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>إضافة</Text>}</TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 12, alignItems: 'center' } as any,
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.primary, fontSize: 11, marginTop: 2 },
  phone: { color: Theme.textMuted, fontSize: 11, marginTop: 1 },
  actMini: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipTxt: { color: Theme.text, fontSize: 12, fontWeight: '700' },
});
