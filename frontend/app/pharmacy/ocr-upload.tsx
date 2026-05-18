import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Platform } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, FileText, Upload, ChevronLeft, Sparkles, Check, X, Edit3, ShoppingCart } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { t, tError } from '@/src/i18n';
import * as DocumentPicker from 'expo-document-picker';

import * as ImagePicker from 'expo-image-picker';
export default function OcrUploadScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [imageB64, setImageB64] = useState('');
  const [result, setResult] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  const pickFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert('رفض الإذن', 'يلزم منح الإذن للكاميرا'); return; }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.65, base64: true });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const b64 = `data:image/jpeg;base64,${res.assets[0].base64}`;
    setImageB64(b64); setResult(null); setItems([]);
  };
  const pickFromGallery = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true, base64: true } as any).catch(() => null);
    if (res && !res.canceled && res.assets?.[0]) {
      const a: any = res.assets[0]; let b64 = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : '';
      if (!b64 && a.uri && Platform.OS === 'web') {
        const r = await fetch(a.uri); const blob = await r.blob();
        b64 = await new Promise<string>(rs => { const fr = new FileReader(); fr.onloadend = () => rs(String(fr.result || '')); fr.readAsDataURL(blob); });
      }
      if (b64) { setImageB64(b64); setResult(null); setItems([]); return; }
    }
    const r2 = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.65, base64: true });
    if (r2.canceled || !r2.assets?.[0]?.base64) return;
    const b64 = `data:image/jpeg;base64,${r2.assets[0].base64}`;
    setImageB64(b64); setResult(null); setItems([]);
  };

  const runOcr = async () => {
    if (!imageB64) { Alert.alert(t('common.notice'), t('ocr.warn.upload_first')); return; }
    if (busy) return;
    setBusy(true);
    try {
      const r: any = await api.ai.prescriptionOcr(imageB64);
      if (!r.ok) { Alert.alert(t('common.error'), tError(r.error || 'parse_failed')); setBusy(false); return; }
      setResult(r);
      const detected = (r.items || []).map((it: any, idx: number) => ({ ...it, _id: idx, selected: (it.confidence || 0) >= 50 }));
      setItems(detected);
    } catch (e: any) { Alert.alert(t('common.error'), tError(e)); }
    finally { setBusy(false); }
  };

  const toggle = (id: number) => setItems(its => its.map(it => it._id === id ? { ...it, selected: !it.selected } : it));
  const updateField = (id: number, field: string, val: any) => setItems(its => its.map(it => it._id === id ? { ...it, [field]: val } : it));

  const addAllToCart = async () => {
    const selected = items.filter(it => it.selected);
    if (!selected.length) { Alert.alert('تنبيه', 'لم يتم اختيار أي عنصر'); return; }
    try {
      for (const it of selected) {
        await api.cart.add({ kind: 'pharmacy', service_id: `ocr-${Date.now()}-${it._id}`, name_ar: it.name_ar, name_en: it.name_en, price: 0, qty: 1, meta: { dose: it.dose, frequency: it.frequency, duration_days: it.duration_days, instructions: it.instructions, source: 'ocr' } });
      }
      Alert.alert('تمت الإضافة', `تمت إضافة ${selected.length} عنصر للسلة`, [{ text: 'حسناً', onPress: () => router.push('/cart' as any) }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.h1}>OCR للوصفة الطبية</Text>
          <Text style={styles.sub}>استخراج الأدوية من الوصفة باستخدام GPT-4o</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 140 }}>
        <GlassCard style={{ padding: 14, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity onPress={pickFromCamera} style={styles.actionBtn}><Camera color="#fff" size={18} /><Text style={styles.actionTxt}>كاميرا</Text></TouchableOpacity>
            <TouchableOpacity onPress={pickFromGallery} style={[styles.actionBtn, { backgroundColor: Theme.accent }]}><FileText color="#fff" size={18} /><Text style={styles.actionTxt}>ملف/صورة</Text></TouchableOpacity>
          </View>
          {imageB64 && (
            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ color: Theme.success, fontWeight: '900', fontSize: 12 }}>✓ تم رفع الملف</Text>
              <TouchableOpacity onPress={runOcr} disabled={busy} style={[styles.ocrBtn, busy && { opacity: 0.5 }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <><Sparkles color="#fff" size={16} /><Text style={{ color: '#fff', fontWeight: '900' }}>استخراج الأدوية</Text></>}
              </TouchableOpacity>
            </View>
          )}
        </GlassCard>

        {result && (
          <>
            {result.diagnosis && <Text style={{ color: Theme.text, fontSize: 12, marginBottom: 6 }}>التشخيص: <Text style={{ fontWeight: '900' }}>{result.diagnosis}</Text></Text>}
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginBottom: 8 }}>الثقة الإجمالية: {result.overall_confidence || 0}%</Text>
            {items.length === 0 ? (
              <GlassCard style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: Theme.danger, fontWeight: '900' }}>لم يتم اكتشاف أدوية في هذه الوصفة</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6 }}>{(result.raw_text || '').slice(0, 200)}</Text>
              </GlassCard>
            ) : (
              <>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14, marginBottom: 8 }}>الأدوية المكتشفة ({items.length})</Text>
                {items.map((it) => (
                  <GlassCard key={it._id} style={{ padding: 12, marginBottom: 8, borderWidth: 1, borderColor: it.selected ? Theme.success : Theme.borderSoft }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                      <TouchableOpacity onPress={() => toggle(it._id)} style={[styles.checkBtn, it.selected && { backgroundColor: Theme.success, borderColor: Theme.success }]}>
                        {it.selected && <Check color="#fff" size={14} />}
                      </TouchableOpacity>
                      <View style={{ flex: 1 }}>
                        <TextInput value={it.name_ar} onChangeText={(v) => updateField(it._id, 'name_ar', v)} placeholder="اسم الدواء" style={styles.medInput} />
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                          <TextInput value={it.dose || ''} onChangeText={(v) => updateField(it._id, 'dose', v)} placeholder="الجرعة" style={[styles.medInput, { flex: 1, fontSize: 11 }]} />
                          <TextInput value={it.frequency || ''} onChangeText={(v) => updateField(it._id, 'frequency', v)} placeholder="التكرار" style={[styles.medInput, { flex: 1, fontSize: 11 }]} />
                        </View>
                        <Text style={{ color: it.confidence >= 70 ? Theme.success : Theme.warning || '#F59E0B', fontSize: 10, marginTop: 4 }}>ثقة: {it.confidence || 0}%</Text>
                      </View>
                    </View>
                  </GlassCard>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {items.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <TouchableOpacity onPress={addAllToCart} style={styles.payBtn}>
            <ShoppingCart color="#fff" size={18} />
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>إضافة المختار للسلة ({items.filter(i => i.selected).length})</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, backgroundColor: Theme.primary },
  actionTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  ocrBtn: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Theme.accent, paddingVertical: 12, borderRadius: 12, alignSelf: 'stretch' },
  checkBtn: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: Theme.borderSoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  medInput: { backgroundColor: Theme.bgSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: Theme.text, fontSize: 13, textAlign: 'right', borderWidth: 1, borderColor: Theme.borderSoft },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: Theme.borderSoft },
  payBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Theme.primary, paddingVertical: 14, borderRadius: 14 },
});
