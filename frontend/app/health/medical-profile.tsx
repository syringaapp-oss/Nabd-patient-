import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Modal, Pressable, ActivityIndicator, Switch, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Plus, Trash2, Heart, AlertOctagon, Activity, Pill, Users, Phone } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const BLOODS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'];

export default function MedicalProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [p, setP] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState<null | 'cd' | 'al' | 'sg' | 'ltm'>(null);
  const [nameInput, setNameInput] = useState('');
  const [extraInput, setExtraInput] = useState('');
  const [bloodOpen, setBloodOpen] = useState(false);

  const load = useCallback(async () => { setLoading(true); try { setP(await api.medicalProfile.get()); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);

  const updateField = async (k: string, v: any) => {
    setP((prev: any) => ({ ...prev, [k]: v }));
    try { await api.medicalProfile.update({ [k]: v }); } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); load(); }
  };

  const addItem = async () => {
    if (!nameInput.trim()) { Alert.alert('أدخل الاسم'); return; }
    try {
      const item: any = { name_ar: nameInput.trim() };
      if (extraInput) item.notes = extraInput;
      let r;
      if (addModal === 'cd') r = await api.medicalProfile.addChronicDisease(item);
      else if (addModal === 'al') r = await api.medicalProfile.addAllergy({ ...item, severity: 'moderate' });
      else if (addModal === 'sg') r = await api.medicalProfile.addSurgery(item);
      else if (addModal === 'ltm') r = await api.medicalProfile.addLongTermMed({ ...item, dose: extraInput || '1', frequency: 'daily' });
      setP(r); setAddModal(null); setNameInput(''); setExtraInput('');
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
  };

  const delItem = async (list: 'cd' | 'al' | 'sg' | 'ltm', id: string) => {
    try {
      let r;
      if (list === 'cd') r = await api.medicalProfile.delChronicDisease(id);
      else if (list === 'al') r = await api.medicalProfile.delAllergy(id);
      else if (list === 'sg') r = await api.medicalProfile.delSurgery(id);
      else r = await api.medicalProfile.delLongTermMed(id);
      setP(r);
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
  };

  if (loading || !p) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>الملف الطبي</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}>
        <View style={styles.note}>
          <Activity color={Theme.primary} size={16} />
          <Text style={{ color: Theme.textMuted, fontSize: 11, flex: 1 }}>هذه المعلومات تساعد الأطباء على وصف العلاج المناسب وتجنب التفاعلات الدوائية الخطيرة.</Text>
        </View>

        {/* PHYSIOLOGY */}
        <Text style={styles.section}>المعلومات الأساسية</Text>
        <GlassCard style={{ padding: 4 }}>
          <TouchableOpacity onPress={() => setBloodOpen(true)} style={styles.row}>
            <View style={[styles.icBox, { backgroundColor: Theme.dangerSoft || '#FEE2E2' }]}><Heart color={Theme.danger} size={18} /></View>
            <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>فصيلة الدم</Text>
            <Text style={{ color: Theme.primary, fontWeight: '900' }}>{p.blood_type || '—'}</Text>
          </TouchableOpacity>
          <View style={styles.row}>
            <View style={[styles.icBox, { backgroundColor: Theme.bgSoft }]}><Text style={{ fontSize: 16 }}>📏</Text></View>
            <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>الطول (سم)</Text>
            <TextInput keyboardType="numeric" value={String(p.height_cm || '')} onChangeText={(v) => updateField('height_cm', v ? parseFloat(v) : undefined)} placeholder="170" placeholderTextColor={Theme.textSubtle} style={styles.inlineInput} />
          </View>
          <View style={styles.row}>
            <View style={[styles.icBox, { backgroundColor: Theme.bgSoft }]}><Text style={{ fontSize: 16 }}>⚖️</Text></View>
            <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>الوزن (كجم)</Text>
            <TextInput keyboardType="numeric" value={String(p.weight_kg || '')} onChangeText={(v) => updateField('weight_kg', v ? parseFloat(v) : undefined)} placeholder="70" placeholderTextColor={Theme.textSubtle} style={styles.inlineInput} />
          </View>
          <View style={styles.row}>
            <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13, marginLeft: 50 }}>مدخن</Text>
            <Switch value={!!p.is_smoker} onValueChange={(v) => updateField('is_smoker', v)} />
          </View>
          {p.gender === 'female' && (
            <View style={styles.row}>
              <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13, marginLeft: 50 }}>حامل</Text>
              <Switch value={!!p.is_pregnant} onValueChange={(v) => updateField('is_pregnant', v)} />
            </View>
          )}
        </GlassCard>

        {/* CHRONIC DISEASES */}
        <ListSection title="الأمراض المزمنة" icon={<AlertOctagon color={Theme.warning} size={18} />} color={Theme.warningSoft} onAdd={() => setAddModal('cd')} items={p.chronic_diseases} onDelete={(id) => delItem('cd', id)} />

        {/* ALLERGIES */}
        <ListSection title="الحساسية" icon={<AlertOctagon color={Theme.danger} size={18} />} color={Theme.dangerSoft || '#FEE2E2'} onAdd={() => setAddModal('al')} items={p.allergies} onDelete={(id) => delItem('al', id)} />

        {/* SURGERIES */}
        <ListSection title="العمليات الجراحية" icon={<Activity color={Theme.primary} size={18} />} color={Theme.primarySoft} onAdd={() => setAddModal('sg')} items={p.surgeries} onDelete={(id) => delItem('sg', id)} />

        {/* LONG TERM MEDS */}
        <ListSection title="الأدوية المزمنة" icon={<Pill color={Theme.success} size={18} />} color={Theme.successSoft} onAdd={() => setAddModal('ltm')} items={p.long_term_medications} onDelete={(id) => delItem('ltm', id)} />
      </ScrollView>

      {/* BLOOD TYPE PICKER */}
      <Modal visible={bloodOpen} animationType="fade" transparent onRequestClose={() => setBloodOpen(false)}>
        <Pressable onPress={() => setBloodOpen(false)} style={styles.backdrop} />
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>اختر فصيلة الدم</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {BLOODS.map((b) => (
              <TouchableOpacity key={b} onPress={() => { updateField('blood_type', b); setBloodOpen(false); }} style={[styles.bloodChip, p.blood_type === b && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
                <Text style={{ color: p.blood_type === b ? '#fff' : Theme.text, fontWeight: '900', fontSize: 13 }}>{b === 'unknown' ? 'غير معروف' : b}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* ADD ITEM MODAL */}
      <Modal visible={!!addModal} animationType="slide" transparent onRequestClose={() => setAddModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable onPress={() => setAddModal(null)} style={styles.backdrop} />
          <View style={styles.sheet}>
            <Text style={styles.modalTitle}>إضافة جديدة</Text>
            <TextInput value={nameInput} onChangeText={setNameInput} placeholder={addModal === 'al' ? 'اسم الحساسية (مثل: البنسلين)' : addModal === 'sg' ? 'اسم العملية' : addModal === 'ltm' ? 'اسم الدواء' : 'اسم المرض'} placeholderTextColor={Theme.textSubtle} style={[styles.bigInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
            <TextInput value={extraInput} onChangeText={setExtraInput} placeholder={addModal === 'ltm' ? 'الجرعة (مثل: 1 قرص)' : 'ملاحظات (اختياري)'} placeholderTextColor={Theme.textSubtle} style={[styles.bigInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
            <PrimaryButton title="إضافة" onPress={addItem} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}

function ListSection({ title, icon, color, items, onAdd, onDelete }: any) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
        <Text style={styles.section}>{title}</Text>
        <TouchableOpacity onPress={onAdd} style={[styles.addBtn, { backgroundColor: color }]} hitSlop={8}>
          <Plus color={Theme.primary} size={14} />
          <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 11 }}>إضافة</Text>
        </TouchableOpacity>
      </View>
      {(items || []).length === 0 ? (
        <GlassCard style={{ padding: 14 }}><Text style={{ color: Theme.textMuted, fontSize: 12, textAlign: 'center' }}>لا يوجد</Text></GlassCard>
      ) : (
        <View style={{ gap: 6 }}>
          {(items || []).map((it: any) => (
            <GlassCard key={it.id} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.icBox, { backgroundColor: color }]}>{icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{it.name_ar}</Text>
                {!!it.notes && <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{it.notes}</Text>}
                {!!it.dose && <Text style={{ color: Theme.textMuted, fontSize: 11 }}>الجرعة: {it.dose}</Text>}
                {!!it.severity && <Text style={{ color: Theme.danger, fontSize: 10 }}>الشدة: {it.severity === 'severe' ? 'شديدة' : it.severity === 'moderate' ? 'متوسطة' : 'بسيطة'}</Text>}
              </View>
              <TouchableOpacity onPress={() => onDelete(it.id)} hitSlop={8}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>
            </GlassCard>
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: 6, backgroundColor: Theme.primarySoft, borderRadius: 12 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12 },
  icBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  inlineInput: { color: Theme.text, fontWeight: '900', fontSize: 14, minWidth: 60, textAlign: 'right', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: Theme.bgSoft },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  modal: { position: 'absolute', left: 24, right: 24, top: '25%', backgroundColor: '#fff', borderRadius: 18, padding: 20 },
  modalTitle: { color: Theme.text, fontWeight: '900', fontSize: 16, marginBottom: 14, textAlign: 'center' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  bigInput: { color: Theme.text, fontSize: 14, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: Theme.bgSoft, marginBottom: 10 },
  bloodChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.bgSoft, borderWidth: 1.5, borderColor: 'transparent' },
});
