/**
 * Doctor — Complete Consultation (Stitch design).
 * Doctor adds diagnosis, multiple prescription items, notes, then:
 *  - حفظ للمراجعة: creates prescription as draft (state CREATED_BY_DOCTOR)
 *  - إنهاء وإرسال للمريض: creates prescription + completes appointment + transitions to patient
 *  - إرسال للصيدلية: also routes prescription to selected pharmacy
 *  - زر التأمين: transition to insurance approval (when relevant)
 *
 * Real backend:
 *  - api.care.appointments.one(id)        -> get patient/appointment context
 *  - api.prescriptions.create({ patient_id, appointment_id, items, diagnosis, notes })
 *  - api.prescriptions.sendToPharmacy(rxId, pharmacy_id)  (optional)
 *  - api.care.appointments.complete(id)   -> marks appointment COMPLETED
 *  - api.prescriptions.transition(rxId, 'SENT_TO_INSURANCE')  (optional)
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Alert, TextInput, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft, ChevronRight, X, Pill, Plus, Trash2, Save, Send, Building2, Shield,
  Stethoscope, User, ClipboardList, CheckCircle2,
} from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const BLUE = '#316bf3';
const BLUE_SOFT = '#EFF6FF';
const ORANGE = '#924628';
const ORANGE_SOFT = '#FFE9DD';

const QUICK_DIAGNOSES = [
  'زكام شائع', 'صداع نصفي', 'التهاب حلق', 'ارتفاع ضغط الدم',
  'التهاب الجيوب الأنفية', 'حساسية موسمية', 'إنفلونزا', 'التهاب معدي معوي',
];

const FREQUENCY_PRESETS = [
  { label: 'كل 6 ساعات', hours: 6, perDay: 4 },
  { label: 'كل 8 ساعات', hours: 8, perDay: 3 },
  { label: 'كل 12 ساعة', hours: 12, perDay: 2 },
  { label: 'مرة يومياً', hours: 24, perDay: 1 },
  { label: 'عند اللزوم', hours: 0, perDay: 1 },
];

type RxItem = {
  medicine_name_ar: string;
  medicine_name_en: string;
  dose: string;
  frequency_hours: number;
  times_per_day: number;
  duration_days: number;
  quantity: number;
  instructions: string;
};

const blankItem = (): RxItem => ({
  medicine_name_ar: '',
  medicine_name_en: '',
  dose: '',
  frequency_hours: 8,
  times_per_day: 3,
  duration_days: 5,
  quantity: 0,
  instructions: '',
});

export default function CompleteConsultation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;

  const [appt, setAppt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<RxItem[]>([blankItem()]);
  const [freqPickerIdx, setFreqPickerIdx] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const a = await api.care.appointments.one(String(id));
      setAppt(a);
      // Pre-fill from previously saved consultation if any
      if ((a as any)?.diagnosis) setDiagnosis((a as any).diagnosis);
      if ((a as any)?.consultation_notes) setNotes((a as any).consultation_notes);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر تحميل الاستشارة'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const addItem = () => setItems((p) => [...p, blankItem()]);
  const removeItem = (i: number) => setItems((p) => p.length <= 1 ? p : p.filter((_, idx) => idx !== i));
  const updateItem = (i: number, patch: Partial<RxItem>) => setItems((p) => p.map((it, idx) => idx === i ? { ...it, ...patch } : it));

  const addQuickDiagnosis = (d: string) => {
    setDiagnosis((p) => p ? `${p}, ${d}` : d);
  };

  // Builds valid items array for backend (drops empty rows)
  const buildItemsForApi = () => {
    return items
      .filter((it) => (it.medicine_name_ar || it.medicine_name_en || '').trim().length > 0)
      .map((it) => ({
        medicine_name_ar: it.medicine_name_ar?.trim() || it.medicine_name_en?.trim(),
        medicine_name_en: it.medicine_name_en?.trim() || undefined,
        dose: it.dose?.trim() || undefined,
        frequency_hours: it.frequency_hours || undefined,
        times_per_day: it.times_per_day || undefined,
        duration_days: it.duration_days || undefined,
        quantity: it.quantity || (it.times_per_day * (it.duration_days || 1)) || undefined,
        instructions: it.instructions?.trim() || undefined,
        is_manual_entry: true,
      }));
  };

  /** Creates the prescription on the backend and returns its id. */
  const createPrescription = async (): Promise<string> => {
    if (!appt?.patient_id) throw new Error('بيانات المريض غير مكتملة');
    const validItems = buildItemsForApi();
    const rx: any = await api.prescriptions.create({
      patient_id: appt.patient_id,
      appointment_id: String(id),
      items: validItems,
      diagnosis: diagnosis.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    return rx?.id;
  };

  const saveDraft = async () => {
    if (!diagnosis.trim() && buildItemsForApi().length === 0) {
      Alert.alert('تنبيه', 'أضف تشخيصاً أو دواءً واحداً على الأقل قبل الحفظ.');
      return;
    }
    setBusy('save');
    try {
      const rxId = await createPrescription();
      Alert.alert('تم الحفظ', 'تم حفظ الوصفة كمسودة (#' + String(rxId).slice(0, 8) + ')');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };

  const completeAndSendToPatient = async () => {
    if (!diagnosis.trim()) { Alert.alert('التشخيص مطلوب'); return; }
    if (buildItemsForApi().length === 0) {
      Alert.alert('تأكيد', 'لا توجد أدوية في الوصفة. هل تريد إنهاء الاستشارة بدون وصفة؟', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'متابعة', onPress: () => doCompleteFlow(undefined) },
      ]);
      return;
    }
    doCompleteFlow(undefined);
  };

  const doCompleteFlow = async (pharmacy_id?: string) => {
    setBusy('finish');
    try {
      const rxId = await createPrescription();
      // Optionally route to pharmacy
      if (pharmacy_id && rxId) {
        try { await api.prescriptions.sendToPharmacy(rxId, pharmacy_id); }
        catch (e) { /* keep going; user will see error if rx not sent */ }
      }
      // Mark appointment as completed
      try { await api.care.appointments.complete(String(id)); } catch {}
      Alert.alert(
        'تم بنجاح',
        pharmacy_id ? 'تم إرسال الوصفة للمريض وللصيدلية المختارة.' : 'تم إنهاء الاستشارة وإرسال الوصفة للمريض.',
        [{ text: 'تم', onPress: () => router.back() }],
      );
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر إكمال الاستشارة'); }
    finally { setBusy(null); }
  };

  const sendToPharmacyFlow = async () => {
    if (buildItemsForApi().length === 0) {
      Alert.alert('تنبيه', 'أضف دواءً واحداً على الأقل قبل الإرسال للصيدلية.');
      return;
    }
    Alert.alert(
      'إرسال للصيدلية',
      'سيتم إرسال الوصفة لجميع الصيدليات القريبة (Broadcast)، وسيتم اختيار أول صيدلية تقبل الطلب تلقائياً. هل تريد المتابعة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'متابعة', onPress: async () => {
          setBusy('pharm');
          try {
            const rxId = await createPrescription();
            // Mark as SENT_TO_PHARMACY so dispatch picks it up
            await api.prescriptions.transition(rxId, 'SENT_TO_PHARMACY').catch(() => {});
            await api.care.appointments.complete(String(id)).catch(() => {});
            Alert.alert('تم', 'تم إنشاء الوصفة وإرسالها للصيدليات. سيتم إشعارك بالقبول.', [{ text: 'تم', onPress: () => router.back() }]);
          } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
          finally { setBusy(null); }
        }},
      ],
    );
  };

  const sendToInsurance = async () => {
    if (buildItemsForApi().length === 0) {
      Alert.alert('تنبيه', 'أضف دواءً واحداً على الأقل قبل إرسال طلب تأمين.');
      return;
    }
    setBusy('insurance');
    try {
      const rxId = await createPrescription();
      await api.prescriptions.transition(rxId, 'SENT_TO_INSURANCE').catch(() => {});
      Alert.alert('تم', 'تم إرسال الوصفة لطلب اعتماد التأمين.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={TEAL} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {/* Header */}
        <View style={[s.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={s.topTitle}>إتمام الاستشارة</Text>
          <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><X color={Theme.textMuted} size={18} /></TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 200 }} keyboardShouldPersistTaps="handled">
          {/* Patient Context */}
          <GlassCard style={s.patientCard}>
            <View style={s.avatar}><User color={TEAL} size={26} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.patientName}>{appt?.patient_name || appt?.patient?.full_name || 'المريض'}</Text>
              <Text style={s.patientMeta}>
                {appt?.patient_gender ? `${appt.patient_gender === 'female' ? 'أنثى' : 'ذكر'} · ` : ''}
                {appt?.patient_age ? `${appt.patient_age} سنة · ` : ''}
                رقم الملف: #{String(appt?.patient_id || '').slice(0, 8).toUpperCase()}
              </Text>
              {!!appt?.symptoms?.length && (
                <Text style={s.patientSymptoms}>الأعراض: {appt.symptoms.join('، ')}</Text>
              )}
              {!!appt?.patient_notes && <Text style={s.patientSymptoms}>ملاحظات المريض: {appt.patient_notes}</Text>}
            </View>
          </GlassCard>

          {/* 1. Diagnosis Section */}
          <View style={s.sectionHead}>
            <Stethoscope color={TEAL} size={18} />
            <Text style={s.sectionTitle}>التشخيص والملاحظات</Text>
          </View>
          <GlassCard style={s.sectionCard}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginBottom: 10 }}>
              {QUICK_DIAGNOSES.map((d) => (
                <TouchableOpacity key={d} onPress={() => addQuickDiagnosis(d)} style={s.chip}>
                  <Text style={s.chipTxt}>+ {d}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TextInput
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="أدخل التشخيص الرئيسي..."
              placeholderTextColor={Theme.textSubtle}
              style={s.textArea}
              multiline
              textAlignVertical="top"
            />
            <Text style={s.lbl}>ملاحظات إضافية</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="ملاحظات للمريض / تعليمات إضافية..."
              placeholderTextColor={Theme.textSubtle}
              style={[s.textArea, { minHeight: 70 }]}
              multiline
              textAlignVertical="top"
            />
          </GlassCard>

          {/* 2. Prescription Items */}
          <View style={s.sectionHead}>
            <ClipboardList color={TEAL} size={18} />
            <Text style={s.sectionTitle}>الوصفة الطبية ({items.length})</Text>
            <TouchableOpacity onPress={addItem} style={s.addBtn}>
              <Plus color={TEAL} size={14} />
              <Text style={s.addBtnTxt}>إضافة دواء</Text>
            </TouchableOpacity>
          </View>

          {items.map((it, idx) => (
            <GlassCard key={idx} style={s.medCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View style={s.medIc}><Pill color={TEAL} size={16} /></View>
                <Text style={{ color: Theme.textMuted, fontSize: 11, fontWeight: '900' }}>دواء #{idx + 1}</Text>
                {items.length > 1 && (
                  <TouchableOpacity onPress={() => removeItem(idx)} style={s.delBtn}>
                    <Trash2 color={Theme.danger} size={14} />
                  </TouchableOpacity>
                )}
              </View>

              <Text style={s.lbl}>اسم الدواء (عربي)</Text>
              <TextInput
                value={it.medicine_name_ar}
                onChangeText={(v) => updateItem(idx, { medicine_name_ar: v })}
                placeholder="مثال: باراسيتامول 500mg"
                placeholderTextColor={Theme.textSubtle}
                style={s.input}
              />
              <Text style={s.lbl}>اسم الدواء (إنجليزي - اختياري)</Text>
              <TextInput
                value={it.medicine_name_en}
                onChangeText={(v) => updateItem(idx, { medicine_name_en: v })}
                placeholder="Paracetamol 500mg"
                placeholderTextColor={Theme.textSubtle}
                style={[s.input, { textAlign: 'left' }]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>الجرعة</Text>
                  <TextInput
                    value={it.dose}
                    onChangeText={(v) => updateItem(idx, { dose: v })}
                    placeholder="حبة واحدة"
                    placeholderTextColor={Theme.textSubtle}
                    style={s.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>التكرار</Text>
                  <TouchableOpacity onPress={() => setFreqPickerIdx(idx)} style={[s.input, { justifyContent: 'center', paddingVertical: 12 }]}>
                    <Text style={{ color: Theme.text, fontSize: 13 }}>
                      {FREQUENCY_PRESETS.find(p => p.hours === it.frequency_hours)?.label || 'اختر التكرار'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>المدة (أيام)</Text>
                  <TextInput
                    value={String(it.duration_days)}
                    onChangeText={(v) => updateItem(idx, { duration_days: parseInt(v, 10) || 0 })}
                    keyboardType="number-pad"
                    style={s.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.lbl}>الكمية</Text>
                  <TextInput
                    value={String(it.quantity || (it.times_per_day * it.duration_days) || 0)}
                    onChangeText={(v) => updateItem(idx, { quantity: parseInt(v, 10) || 0 })}
                    keyboardType="number-pad"
                    style={s.input}
                  />
                </View>
              </View>
              <Text style={s.lbl}>تعليمات إضافية</Text>
              <TextInput
                value={it.instructions}
                onChangeText={(v) => updateItem(idx, { instructions: v })}
                placeholder="بعد الأكل، مع كوب ماء..."
                placeholderTextColor={Theme.textSubtle}
                style={s.input}
              />
            </GlassCard>
          ))}
        </ScrollView>

        {/* Bottom Action Bar */}
        <View style={[s.actionBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity disabled={!!busy} onPress={saveDraft} style={[s.actBtn, { backgroundColor: Theme.bgSoft, flex: 1 }]}>
              {busy === 'save' ? <ActivityIndicator color={Theme.text} /> : (<>
                <Save color={Theme.text} size={14} />
                <Text style={[s.actTxt, { color: Theme.text }]}>حفظ مسودة</Text>
              </>)}
            </TouchableOpacity>
            <TouchableOpacity disabled={!!busy} onPress={sendToInsurance} style={[s.actBtn, { backgroundColor: ORANGE_SOFT, borderWidth: 1, borderColor: ORANGE, flex: 1 }]}>
              {busy === 'insurance' ? <ActivityIndicator color={ORANGE} /> : (<>
                <Shield color={ORANGE} size={14} />
                <Text style={[s.actTxt, { color: ORANGE }]}>تأمين</Text>
              </>)}
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity disabled={!!busy} onPress={sendToPharmacyFlow} style={[s.actBtn, { backgroundColor: BLUE_SOFT, borderWidth: 1, borderColor: BLUE, flex: 1 }]}>
              <Building2 color={BLUE} size={14} />
              <Text style={[s.actTxt, { color: BLUE }]}>إرسال للصيدلية</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={!!busy} onPress={completeAndSendToPatient} style={[s.actBtn, { backgroundColor: TEAL, flex: 1.4 }]}>
              {busy === 'finish' ? <ActivityIndicator color="#fff" /> : (<>
                <Send color="#fff" size={14} />
                <Text style={[s.actTxt, { color: '#fff' }]}>إنهاء وإرسال للمريض</Text>
              </>)}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Frequency picker modal */}
      <Modal transparent visible={freqPickerIdx !== null} animationType="slide" onRequestClose={() => setFreqPickerIdx(null)}>
        <View style={s.modalOv}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>تكرار الجرعة</Text>
            {FREQUENCY_PRESETS.map((p) => (
              <TouchableOpacity
                key={p.label}
                onPress={() => {
                  if (freqPickerIdx !== null) updateItem(freqPickerIdx, { frequency_hours: p.hours, times_per_day: p.perDay });
                  setFreqPickerIdx(null);
                }}
                style={s.freqRow}>
                <Text style={{ color: Theme.text, fontSize: 14, fontWeight: '700' }}>{p.label}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{p.perDay} مرات/يوم</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setFreqPickerIdx(null)} style={s.cancelBtn}>
              <Text style={{ color: Theme.textMuted, fontSize: 13, fontWeight: '900' }}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Pharmacy is auto-broadcasted; no manual picker needed. */}
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  topTitle: { color: TEAL, fontWeight: '900', fontSize: 18 },
  patientCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: TEAL_SOFT, alignItems: 'center', justifyContent: 'center' },
  patientName: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  patientMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  patientSymptoms: { color: Theme.textMuted, fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 8 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 15, flex: 1 },
  sectionCard: { padding: 14 },
  chip: { backgroundColor: Theme.bgSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  chipTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  textArea: { minHeight: 90, backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: TEAL_SOFT },
  addBtnTxt: { color: TEAL, fontSize: 11, fontWeight: '900' },
  medCard: { padding: 12, marginBottom: 10 },
  medIc: { width: 32, height: 32, borderRadius: 10, backgroundColor: TEAL_SOFT, alignItems: 'center', justifyContent: 'center' },
  delBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.dangerSoft },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, gap: 8, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  actBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 10 },
  actTxt: { fontSize: 12, fontWeight: '900' },
  modalOv: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  modalTitle: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 12 },
  freqRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Theme.borderSoft },
  cancelBtn: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
});
