/**
 * Provider Lab/Radiology Inbox — list bookings, assign technician, upload reports.
 * Uses /labs/provider/inbox + /radiology/provider/inbox.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Modal, KeyboardAvoidingView, Platform, TextInput, FlatList } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ChevronLeft, FlaskConical, ScanLine, UserCheck, Upload, FileText, CheckCircle2, Clock } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function ProviderDiagnosticInbox() {
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<'lab' | 'radiology'>((kindParam === 'radiology' ? 'radiology' : 'lab'));
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadFor, setUploadFor] = useState<any | null>(null);

  const load = useCallback(async () => {
    try {
      const d: any = kind === 'lab' ? await api.labs2.providerInbox() : await api.radiology2.providerInbox();
      setItems(Array.isArray(d) ? d : []);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر التحميل'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [kind]);
  useEffect(() => { load(); }, [load]);

  const assignMe = async (id: string) => {
    setBusyId(id);
    try {
      if (kind === 'lab') await api.labs2.assignTechnician(id);
      else await api.radiology2.assignTechnician(id);
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل التعيين'); }
    finally { setBusyId(null); }
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>{kind === 'lab' ? 'طلبات المختبر' : 'طلبات الأشعة'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginBottom: 6 }}>
        {(['lab', 'radiology'] as const).map((k) => {
          const active = k === kind;
          const Icon = k === 'lab' ? FlaskConical : ScanLine;
          return (
            <TouchableOpacity key={k} onPress={() => setKind(k)} style={[s.tab, active && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
              <Icon color={active ? '#fff' : Theme.primary} size={14} />
              <Text style={[s.tabTxt, { color: active ? '#fff' : Theme.text }]}>{k === 'lab' ? 'مختبر' : 'أشعة'}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={items}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 30, alignItems: 'center', gap: 8 }}>
              <FileText color={Theme.textMuted} size={28} />
              <Text style={{ color: Theme.textMuted }}>لا توجد حجوزات بعد</Text>
            </GlassCard>
          }
          renderItem={({ item }) => {
            const hasReports = (item.reports || []).length > 0;
            const assigned = !!item.technician_id;
            return (
              <GlassCard style={s.card}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={s.cardIc}>{kind === 'lab' ? <FlaskConical color={Theme.primary} size={18} /> : <ScanLine color={Theme.primary} size={18} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{item.patient_name || 'عميل'}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                      <View style={[s.statePill, { backgroundColor: hasReports ? Theme.successSoft : Theme.primarySoft }]}>
                        <Text style={[s.stateTxt, { color: hasReports ? Theme.success : Theme.primary }]}>{item.state}</Text>
                      </View>
                      <Text style={s.sub}>{item.location_type === 'home' ? 'زيارة منزلية' : 'في المركز'}</Text>
                      {!!item.scheduled_at && <Text style={s.sub}><Clock color={Theme.textMuted} size={11} /> {new Date(item.scheduled_at).toLocaleString('ar-SA')}</Text>}
                    </View>
                    {hasReports && <Text style={[s.sub, { color: Theme.success, marginTop: 3 }]}>عدد التقارير المرفوعة: {item.reports.length}</Text>}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                  {!assigned && (
                    <TouchableOpacity disabled={busyId === item.id} onPress={() => assignMe(item.id)} style={[s.btn, { backgroundColor: Theme.primarySoft, flex: 1 }]}>
                      {busyId === item.id ? <ActivityIndicator color={Theme.primary} size="small" /> : <><UserCheck color={Theme.primary} size={14} /><Text style={[s.btnTxt, { color: Theme.primary }]}>استلام</Text></>}
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => router.push(`/(provider)/diagnostics/result/${item.id}?kind=${kind}` as any)} style={[s.btn, { backgroundColor: Theme.primary, flex: 1.4 }]}>
                    <FileText color="#fff" size={14} /><Text style={[s.btnTxt, { color: '#fff' }]}>إدخال النتائج</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setUploadFor(item)} style={[s.btn, { backgroundColor: Theme.bgSoft }]}>
                    <Upload color={Theme.text} size={14} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => router.push(`/chat/${kind}/${item.id}` as any)} style={[s.btn, { backgroundColor: Theme.bgSoft }]}>
                    <Text style={[s.btnTxt, { color: Theme.text }]}>دردشة</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            );
          }}
        />
      )}

      {!!uploadFor && <UploadReportModal kind={kind} booking={uploadFor} onClose={() => setUploadFor(null)} onUploaded={async () => { setUploadFor(null); await load(); }} />}
    </ScreenGradient>
  );
}

function UploadReportModal({ kind, booking, onClose, onUploaded }: { kind: 'lab' | 'radiology'; booking: any; onClose: () => void; onUploaded: () => void }) {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [pickedB64, setPickedB64] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<string>('application/pdf');
  const [pickedName, setPickedName] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const pickPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      const a: any = res.assets[0];
      // read base64
      const FileSystem = await import('expo-file-system');
      const b64 = await (FileSystem as any).readAsStringAsync(a.uri, { encoding: 'base64' });
      setPickedB64(b64); setPickedMime(a.mimeType || 'application/pdf'); setPickedName(a.name || 'report.pdf');
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر اختيار الملف'); }
  };
  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('صلاحية', 'يجب السماح بالوصول للصور'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, base64: true, quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setPickedB64(a.base64 || null); setPickedMime(a.mimeType || 'image/jpeg'); setPickedName(`scan_${Date.now()}.jpg`);
  };
  const save = async () => {
    if (!pickedB64) { Alert.alert('خطأ', 'يجب اختيار ملف PDF أو صورة'); return; }
    setBusy(true);
    try {
      const body = { name: name.trim() || pickedName, mime: pickedMime, base64: pickedB64, notes: notes.trim() || undefined };
      if (kind === 'lab') await api.labs2.uploadReport(booking.id, body);
      else await api.radiology2.uploadReport(booking.id, body);
      Alert.alert('تم', 'تم رفع التقرير بنجاح. سيراه العميل.');
      onUploaded();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'تعذر الرفع'); }
    finally { setBusy(false); }
  };
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={ms.ov}>
        <View style={ms.card}>
          <Text style={ms.title}>رفع تقرير {kind === 'lab' ? 'مختبر' : 'أشعة'}</Text>
          <Text style={ms.sub}>للحجز #{String(booking.id).slice(0, 8)} · {booking.patient_name}</Text>
          <Text style={ms.lbl}>اسم الملف</Text>
          <TextInput value={name} onChangeText={setName} placeholder={pickedName || 'مثال: CBC Report'} placeholderTextColor={Theme.textSubtle} style={ms.input} />
          <Text style={ms.lbl}>ملاحظات (اختياري)</Text>
          <TextInput value={notes} onChangeText={setNotes} placeholder="ملاحظات الفني/الطبيب" placeholderTextColor={Theme.textSubtle} multiline style={[ms.input, { height: 60, textAlignVertical: 'top' }]} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TouchableOpacity onPress={pickPdf} style={[ms.pickBtn, pickedMime.includes('pdf') && pickedB64 ? ms.pickActive : null]}><FileText color={pickedMime.includes('pdf') && pickedB64 ? '#fff' : Theme.primary} size={16} /><Text style={[ms.pickTxt, pickedMime.includes('pdf') && pickedB64 ? { color: '#fff' } : null]}>PDF</Text></TouchableOpacity>
            <TouchableOpacity onPress={pickImage} style={[ms.pickBtn, pickedMime.includes('image') && pickedB64 ? ms.pickActive : null]}><Upload color={pickedMime.includes('image') && pickedB64 ? '#fff' : Theme.primary} size={16} /><Text style={[ms.pickTxt, pickedMime.includes('image') && pickedB64 ? { color: '#fff' } : null]}>صورة</Text></TouchableOpacity>
          </View>
          {!!pickedB64 && <Text style={{ color: Theme.success, fontSize: 11, marginTop: 6, fontWeight: '800' }}>✓ تم اختيار {pickedName}</Text>}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <TouchableOpacity onPress={onClose} style={[ms.btn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity onPress={save} disabled={busy || !pickedB64} style={[ms.btn, { backgroundColor: Theme.primary, flex: 1.5, opacity: !pickedB64 ? 0.5 : 1 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '900' }}>تأكيد ورفع التقرير</Text>}</TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabTxt: { fontSize: 12, fontWeight: '800' },
  card: { padding: 12, marginBottom: 8 } as any,
  cardIc: { width: 38, height: 38, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.textMuted, fontSize: 11 },
  statePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  stateTxt: { fontSize: 10, fontWeight: '900' },
  btn: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', padding: 10, borderRadius: 10 },
  btnTxt: { fontSize: 11, fontWeight: '900' },
});
const ms = StyleSheet.create({
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  card: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 32 },
  title: { color: Theme.text, fontSize: 16, fontWeight: '900', marginBottom: 4 },
  sub: { color: Theme.textMuted, fontSize: 11, marginBottom: 10 },
  lbl: { color: Theme.textMuted, fontSize: 11, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  btn: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pickBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 10, backgroundColor: Theme.primarySoft, borderWidth: 1, borderColor: Theme.primarySoft },
  pickActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  pickTxt: { color: Theme.primary, fontWeight: '900', fontSize: 12 },
});
