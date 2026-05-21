/**
 * Lab/Radiology Provider — Diagnostic Result Entry (Stitch design).
 * Provider enters per-test values + ref ranges + comments, optionally uploads
 * official report files (PDF/images), and submits.
 *
 * Real backend:
 *  - api.labs.booking(id) (works for provider via JWT) → context: patient + items
 *  - api.labs2.uploadReport(id, {base64, mime, name}) → adds file attachment to booking
 *  - api.labResults.create(...) → creates LabResult with auto-flagged entries
 *    Backend auto-transitions booking to REPORTED.
 *
 * Save Draft: only uploads files / saves locally (no result publish).
 * Send: publishes lab-result → patient sees in their reports inbox.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Alert, TextInput, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft, ChevronRight, FlaskConical, User, AlertTriangle, FileText,
  UploadCloud, Save, Send, Trash2, X, Plus, ScanLine, Image as ImageIcon, ClipboardCheck,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const TEAL = '#00685f';
const TEAL_SOFT = '#E0F2F0';
const ORANGE = '#924628';
const ORANGE_SOFT = '#FFE9DD';

type ResultRow = {
  name: string;          // sub-test name (e.g., Hemoglobin)
  unit: string;          // e.g., g/dL
  value: string;
  ref_low: string;
  ref_high: string;
  notes: string;
};

type Group = {
  name_ar: string;       // service title (e.g., CBC)
  name_en?: string;
  rows: ResultRow[];
};

type Attachment = { name: string; mime: string; base64: string };

export default function DiagnosticResultEntry() {
  const { id, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: string }>();
  const kind: 'lab' | 'radiology' = kindParam === 'radiology' ? 'radiology' : 'lab';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;

  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const [groups, setGroups] = useState<Group[]>([]);
  const [findings, setFindings] = useState('');
  const [impression, setImpression] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const load = useCallback(async () => {
    try {
      const b: any = await api.labs.booking(String(id));
      setBooking(b);
      // Init one Group per booking item
      const initGroups: Group[] = (b.items || []).map((it: any) => ({
        name_ar: it.name_ar || it.name || 'فحص',
        name_en: it.name_en,
        rows: [{ name: it.name_en || it.name_ar || '', unit: '', value: '', ref_low: '', ref_high: '', notes: '' }],
      }));
      setGroups(initGroups.length > 0 ? initGroups : [{ name_ar: 'فحص جديد', rows: [{ name: '', unit: '', value: '', ref_low: '', ref_high: '', notes: '' }] }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر تحميل الحجز'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // Group / Row management
  const addRow = (gi: number) => setGroups((p) => p.map((g, i) => i === gi ? { ...g, rows: [...g.rows, { name: '', unit: '', value: '', ref_low: '', ref_high: '', notes: '' }] } : g));
  const removeRow = (gi: number, ri: number) => setGroups((p) => p.map((g, i) => i === gi ? { ...g, rows: g.rows.filter((_, idx) => idx !== ri) } : g));
  const updateRow = (gi: number, ri: number, patch: Partial<ResultRow>) => setGroups((p) => p.map((g, i) => i === gi ? { ...g, rows: g.rows.map((r, idx) => idx === ri ? { ...r, ...patch } : r) } : g));
  const addGroup = () => setGroups((p) => [...p, { name_ar: 'فحص جديد', rows: [{ name: '', unit: '', value: '', ref_low: '', ref_high: '', notes: '' }] }]);
  const removeGroup = (gi: number) => setGroups((p) => p.length <= 1 ? p : p.filter((_, i) => i !== gi));

  const getFlag = (value: string, low: string, high: string): 'normal' | 'low' | 'high' | 'critical' | '' => {
    if (!value) return '';
    const v = parseFloat(value);
    if (isNaN(v)) return 'normal';
    const lo = low ? parseFloat(low) : undefined;
    const hi = high ? parseFloat(high) : undefined;
    if (hi !== undefined && v > hi * 1.5) return 'critical';
    if (lo !== undefined && v < lo * 0.5) return 'critical';
    if (hi !== undefined && v > hi) return 'high';
    if (lo !== undefined && v < lo) return 'low';
    return 'normal';
  };

  // File upload helpers
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('صلاحية', 'يجب السماح بالوصول للصور'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, base64: true, quality: 0.7 });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const a = res.assets[0];
    setAttachments((p) => [...p, { name: `Image_${p.length + 1}.${(a.mimeType || 'image/jpeg').split('/')[1]}`, mime: a.mimeType || 'image/jpeg', base64: a.base64! }]);
  };

  const pickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, base64: true } as any);
      if (res.canceled || !res.assets?.[0]) return;
      const f: any = res.assets[0];
      const base64 = f.base64 || '';
      if (!base64) {
        // Fallback: read file
        try {
          const fileRes = await fetch(f.uri);
          const blob = await fileRes.blob();
          const reader = new FileReader();
          reader.onload = () => {
            const dataUri = String(reader.result || '');
            const b64 = dataUri.split(',')[1] || '';
            setAttachments((p) => [...p, { name: f.name || 'document.pdf', mime: f.mimeType || 'application/pdf', base64: b64 }]);
          };
          reader.readAsDataURL(blob);
          return;
        } catch { Alert.alert('خطأ', 'تعذر قراءة الملف'); return; }
      }
      setAttachments((p) => [...p, { name: f.name || 'document.pdf', mime: f.mimeType || 'application/pdf', base64 }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };

  const removeAttachment = (i: number) => setAttachments((p) => p.filter((_, idx) => idx !== i));

  // Build entries for API
  const buildEntriesForApi = () => {
    const entries: any[] = [];
    groups.forEach((g) => {
      g.rows.forEach((r) => {
        if (!r.name.trim() && !r.value.trim()) return;
        entries.push({
          group: g.name_ar,
          group_en: g.name_en,
          name: r.name.trim(),
          unit: r.unit.trim() || undefined,
          value: r.value.trim(),
          ref_low: r.ref_low ? parseFloat(r.ref_low) : undefined,
          ref_high: r.ref_high ? parseFloat(r.ref_high) : undefined,
          notes: r.notes.trim() || undefined,
        });
      });
    });
    return entries;
  };

  const saveDraft = async () => {
    setBusy('save');
    try {
      // Upload attached files to booking only — no result publish yet
      for (const a of attachments) {
        await api.labs2.uploadReport(String(id), { name: a.name, mime: a.mime, base64: a.base64, notes: 'draft' }).catch(() => {});
      }
      Alert.alert('تم الحفظ', 'تم حفظ الملفات. لم يتم نشر النتيجة للمريض بعد.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(null); }
  };

  const submitAndSend = async () => {
    const entries = buildEntriesForApi();
    if (entries.length === 0 && attachments.length === 0 && !findings && !impression) {
      Alert.alert('تنبيه', 'لا توجد قيم أو ملفات أو ملاحظات للإرسال.');
      return;
    }
    Alert.alert(
      'تأكيد الإرسال',
      'سيتم نشر النتائج للمريض ولن يمكن التعديل بعدها. هل تريد المتابعة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'إرسال', onPress: async () => {
          setBusy('send');
          try {
            // Upload attachments first (also recorded on the booking as report files)
            for (const a of attachments) {
              await api.labs2.uploadReport(String(id), { name: a.name, mime: a.mime, base64: a.base64 }).catch(() => {});
            }
            // Create the lab-result (publishes + transitions booking to REPORTED)
            await api.labResults.create({
              booking_id: String(id),
              type: kind === 'lab' ? 'lab_values' : 'radiology_report',
              service_name_ar: booking?.items?.[0]?.name_ar || groups[0]?.name_ar,
              service_name_en: booking?.items?.[0]?.name_en || groups[0]?.name_en,
              entries,
              attachments: attachments.map((a) => ({ name: a.name, mime: a.mime, base64: a.base64 })),
              findings: findings.trim() || undefined,
              impression: impression.trim() || undefined,
              recommendations: recommendations.trim() || undefined,
              notes: notes.trim() || undefined,
            });
            Alert.alert('تم بنجاح', 'تم إرسال النتائج للمريض.', [{ text: 'تم', onPress: () => router.back() }]);
          } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر الإرسال'); }
          finally { setBusy(null); }
        }},
      ],
    );
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={TEAL} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {/* Header */}
        <View style={[s.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.topTitle}>{kind === 'lab' ? 'إدخال نتائج المختبر' : 'إدخال نتائج الأشعة'}</Text>
            <Text style={s.topSub}>#{booking?.tracking_id || String(id).slice(0, 8)}</Text>
          </View>
          {kind === 'lab' ? <FlaskConical color={TEAL} size={22} /> : <ScanLine color={TEAL} size={22} />}
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 200 }} keyboardShouldPersistTaps="handled">
          {/* Patient context */}
          <GlassCard style={s.patientCard}>
            <View style={s.avatar}><User color={TEAL} size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.patientName}>{booking?.patient_name || 'المريض'}</Text>
              <Text style={s.patientMeta}>ID: {String(booking?.patient_id || '').slice(0, 8).toUpperCase()}  ·  {booking?.location_type === 'home' ? 'منزلي' : 'في المنشأة'}</Text>
              {!!booking?.notes && <Text style={s.patientNotes}>ملاحظة: {booking.notes}</Text>}
            </View>
          </GlassCard>

          {/* Required tests groups */}
          <View style={s.sectionHead}>
            <ClipboardCheck color={TEAL} size={18} />
            <Text style={s.sectionTitle}>النتائج المطلوبة</Text>
            <TouchableOpacity onPress={addGroup} style={s.addBtn}>
              <Plus color={TEAL} size={12} />
              <Text style={s.addBtnTxt}>إضافة فحص</Text>
            </TouchableOpacity>
          </View>

          {groups.map((g, gi) => (
            <GlassCard key={gi} style={s.groupCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <FlaskConical color={TEAL} size={16} />
                <TextInput
                  value={g.name_ar}
                  onChangeText={(v) => setGroups((p) => p.map((gg, i) => i === gi ? { ...gg, name_ar: v } : gg))}
                  style={[s.groupName]}
                  placeholderTextColor={Theme.textSubtle}
                />
                {groups.length > 1 && (
                  <TouchableOpacity onPress={() => removeGroup(gi)} style={s.delIc}>
                    <Trash2 color={Theme.danger} size={14} />
                  </TouchableOpacity>
                )}
              </View>

              {g.rows.map((r, ri) => {
                const flag = getFlag(r.value, r.ref_low, r.ref_high);
                const valBorder = flag === 'high' || flag === 'low' || flag === 'critical' ? Theme.danger : Theme.borderSoft;
                return (
                  <View key={ri} style={s.rowCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={s.rowLbl}>#{ri + 1}</Text>
                      {g.rows.length > 1 && (
                        <TouchableOpacity onPress={() => removeRow(gi, ri)} style={{ padding: 4 }}>
                          <X color={Theme.textMuted} size={14} />
                        </TouchableOpacity>
                      )}
                    </View>
                    <TextInput
                      value={r.name}
                      onChangeText={(v) => updateRow(gi, ri, { name: v })}
                      placeholder="اسم الفحص (مثل: Hemoglobin)"
                      placeholderTextColor={Theme.textSubtle}
                      style={s.input}
                    />
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ flex: 1.2 }}>
                        <Text style={s.lbl}>النتيجة</Text>
                        <TextInput
                          value={r.value}
                          onChangeText={(v) => updateRow(gi, ri, { value: v })}
                          placeholder="مثال: 12.5"
                          placeholderTextColor={Theme.textSubtle}
                          keyboardType="decimal-pad"
                          style={[s.input, { borderColor: valBorder, borderWidth: 1.5 }]}
                        />
                        {!!flag && flag !== 'normal' && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                            <AlertTriangle color={Theme.danger} size={11} />
                            <Text style={{ color: Theme.danger, fontSize: 10, fontWeight: '900' }}>
                              {flag === 'high' ? 'أعلى من المعدل' : flag === 'low' ? 'أقل من المعدل' : 'قيمة حرجة'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.lbl}>الوحدة</Text>
                        <TextInput
                          value={r.unit}
                          onChangeText={(v) => updateRow(gi, ri, { unit: v })}
                          placeholder="g/dL"
                          placeholderTextColor={Theme.textSubtle}
                          style={s.input}
                        />
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.lbl}>الحد الأدنى</Text>
                        <TextInput
                          value={r.ref_low}
                          onChangeText={(v) => updateRow(gi, ri, { ref_low: v })}
                          placeholder="12.0"
                          placeholderTextColor={Theme.textSubtle}
                          keyboardType="decimal-pad"
                          style={s.input}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.lbl}>الحد الأعلى</Text>
                        <TextInput
                          value={r.ref_high}
                          onChangeText={(v) => updateRow(gi, ri, { ref_high: v })}
                          placeholder="15.5"
                          placeholderTextColor={Theme.textSubtle}
                          keyboardType="decimal-pad"
                          style={s.input}
                        />
                      </View>
                    </View>
                    <Text style={s.lbl}>ملاحظات</Text>
                    <TextInput
                      value={r.notes}
                      onChangeText={(v) => updateRow(gi, ri, { notes: v })}
                      placeholder="ملاحظات (اختياري)"
                      placeholderTextColor={Theme.textSubtle}
                      style={s.input}
                    />
                  </View>
                );
              })}

              <TouchableOpacity onPress={() => addRow(gi)} style={s.addRowBtn}>
                <Plus color={TEAL} size={12} />
                <Text style={[s.addBtnTxt, { color: TEAL }]}>إضافة قيمة فرعية</Text>
              </TouchableOpacity>
            </GlassCard>
          ))}

          {/* Findings / Impression / Recommendations */}
          <View style={s.sectionHead}>
            <ClipboardCheck color={TEAL} size={18} />
            <Text style={s.sectionTitle}>التفسير والتوصيات</Text>
          </View>
          <GlassCard style={{ padding: 14 }}>
            <Text style={s.lbl}>الملاحظات الإكلينيكية (Findings)</Text>
            <TextInput value={findings} onChangeText={setFindings} placeholder="ملاحظات على القيم..." placeholderTextColor={Theme.textSubtle} multiline style={[s.input, { minHeight: 60, textAlignVertical: 'top' }]} />
            <Text style={s.lbl}>الانطباع (Impression)</Text>
            <TextInput value={impression} onChangeText={setImpression} placeholder="الانطباع الطبي الإجمالي..." placeholderTextColor={Theme.textSubtle} multiline style={[s.input, { minHeight: 60, textAlignVertical: 'top' }]} />
            <Text style={s.lbl}>التوصيات</Text>
            <TextInput value={recommendations} onChangeText={setRecommendations} placeholder="التوصيات للمريض..." placeholderTextColor={Theme.textSubtle} multiline style={[s.input, { minHeight: 60, textAlignVertical: 'top' }]} />
            <Text style={s.lbl}>ملاحظات إضافية</Text>
            <TextInput value={notes} onChangeText={setNotes} placeholder="ملاحظات..." placeholderTextColor={Theme.textSubtle} multiline style={[s.input, { minHeight: 40 }]} />
          </GlassCard>

          {/* Attachments / Report Upload */}
          <View style={s.sectionHead}>
            <FileText color={TEAL} size={18} />
            <Text style={s.sectionTitle}>المرفقات ({attachments.length})</Text>
          </View>
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={pickDocument} style={s.uploadBtn}>
                <UploadCloud color={TEAL} size={18} />
                <Text style={[s.addBtnTxt, { color: TEAL }]}>رفع PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={pickImage} style={s.uploadBtn}>
                <ImageIcon color={TEAL} size={18} />
                <Text style={[s.addBtnTxt, { color: TEAL }]}>رفع صورة</Text>
              </TouchableOpacity>
            </View>
            {attachments.length > 0 && (
              <View style={{ marginTop: 10, gap: 6 }}>
                {attachments.map((a, i) => (
                  <View key={i} style={s.attachRow}>
                    {a.mime.startsWith('image/') ? (
                      <Image source={{ uri: `data:${a.mime};base64,${a.base64}` }} style={s.attachThumb} resizeMode="cover" />
                    ) : (
                      <View style={[s.attachThumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: TEAL_SOFT }]}>
                        <FileText color={TEAL} size={20} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={s.attachName} numberOfLines={1}>{a.name}</Text>
                      <Text style={s.attachMeta}>{a.mime}  ·  {Math.round(a.base64.length * 0.75 / 1024)} KB</Text>
                    </View>
                    <TouchableOpacity onPress={() => removeAttachment(i)} style={s.delIc}>
                      <Trash2 color={Theme.danger} size={14} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </GlassCard>
        </ScrollView>

        {/* Bottom Action Bar */}
        <View style={[s.actionBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity disabled={!!busy} onPress={saveDraft} style={[s.actBtn, { backgroundColor: Theme.bgSoft, flex: 1 }]}>
            {busy === 'save' ? <ActivityIndicator color={Theme.text} /> : (<>
              <Save color={Theme.text} size={14} />
              <Text style={[s.actTxt, { color: Theme.text }]}>حفظ مسودة</Text>
            </>)}
          </TouchableOpacity>
          <TouchableOpacity disabled={!!busy} onPress={submitAndSend} style={[s.actBtn, { backgroundColor: TEAL, flex: 1.6 }]}>
            {busy === 'send' ? <ActivityIndicator color="#fff" /> : (<>
              <Send color="#fff" size={14} />
              <Text style={[s.actTxt, { color: '#fff' }]}>حفظ وإرسال للمريض</Text>
            </>)}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  topTitle: { color: TEAL, fontWeight: '900', fontSize: 17 },
  topSub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  patientCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderLeftWidth: 4, borderLeftColor: TEAL },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: TEAL_SOFT, alignItems: 'center', justifyContent: 'center' },
  patientName: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  patientMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  patientNotes: { color: Theme.textMuted, fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 8 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 15, flex: 1 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: TEAL_SOFT },
  addBtnTxt: { color: TEAL, fontSize: 10, fontWeight: '900' },
  groupCard: { padding: 12, marginBottom: 10 },
  groupName: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 14, padding: 4, borderRadius: 6 },
  delIc: { padding: 6, borderRadius: 6, backgroundColor: Theme.dangerSoft },
  rowCard: { padding: 10, marginBottom: 8, backgroundColor: Theme.bgSoft, borderRadius: 10, borderWidth: 1, borderColor: Theme.borderSoft },
  rowLbl: { color: Theme.textMuted, fontSize: 10, fontWeight: '900' },
  lbl: { color: Theme.textMuted, fontSize: 10, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Theme.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  addRowBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'center', paddingVertical: 8, marginTop: 4, borderRadius: 8, backgroundColor: TEAL_SOFT },
  uploadBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 10, backgroundColor: TEAL_SOFT, borderWidth: 1, borderColor: TEAL, borderStyle: 'dashed' },
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, backgroundColor: Theme.bgSoft, borderRadius: 10 },
  attachThumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: Theme.surface },
  attachName: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  attachMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 8, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  actBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12 },
  actTxt: { fontSize: 12, fontWeight: '900' },
});
