import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { X, FileUp, CheckCircle2, AlertTriangle, FileText, Trash2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { providerApi, DOC_LABELS_AR } from '@/src/api/provider';
import { useProvider } from '@/src/contexts/ProviderContext';

export default function KycUpload() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { required_documents, account } = useProvider();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const r: any = await providerApi.kyc.list(); setDocs(r?.documents || []); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const pickAndUpload = async (doc_type: string) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('إذن مرفوض'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      setUploadingType(doc_type);
      await providerApi.kyc.upload({ doc_type, file: { mime: a.mimeType || 'image/jpeg', data_base64: a.base64 || '', original_name: a.fileName || `${doc_type}.jpg` } });
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setUploadingType(null); }
  };

  const allUploaded = required_documents.length > 0 && required_documents.every((dt) => docs.some((d) => d.doc_type === dt));

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>الوثائق والتراخيص</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 120 }}>
        <GlassCard style={{ padding: 12, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[styles.step, { backgroundColor: Theme.primary }]}><Text style={styles.stepN}>1</Text></View>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>خطوة 1 من 3: المستندات</Text>
          </View>
          <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6 }}>ارفع الوثائق المطلوبة. بتنسيق صورة واضحة (JPG/PNG/PDF حتى 8MB).</Text>
        </GlassCard>
        {loading ? <ActivityIndicator color={Theme.primary} /> : (
          <View style={{ gap: 10 }}>
            {required_documents.map((dt) => {
              const doc = docs.find((d) => d.doc_type === dt);
              const busy = uploadingType === dt;
              const reviewBadge = doc?.review_status === 'approved' ? { c: Theme.success, l: 'معتمد', icon: CheckCircle2 } : doc?.review_status === 'rejected' || doc?.review_status === 'needs_replacement' ? { c: Theme.danger, l: doc.review_status === 'rejected' ? 'مرفوض' : 'يحتاج استبدال', icon: AlertTriangle } : { c: Theme.warning, l: 'قيد المراجعة', icon: AlertTriangle };
              const Ic = reviewBadge.icon;
              return (
                <GlassCard key={dt} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.docIc, doc && { backgroundColor: reviewBadge.c + '22' }]}>{doc ? <Ic color={reviewBadge.c} size={20} /> : <FileText color={Theme.primary} size={20} />}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{DOC_LABELS_AR[dt] || dt}</Text>
                      <Text style={{ color: doc ? reviewBadge.c : Theme.textMuted, fontSize: 11, marginTop: 2, fontWeight: doc ? '800' : '400' }}>{doc ? reviewBadge.l : 'غير مرفوع'}</Text>
                    </View>
                    <TouchableOpacity onPress={() => pickAndUpload(dt)} disabled={busy} style={[styles.uploadBtn, doc && { backgroundColor: Theme.bgSoft }]}>
                      {busy ? <ActivityIndicator size="small" color={Theme.primary} /> : <FileUp color={Theme.primary} size={16} />}
                      <Text style={styles.uploadTxt}>{doc ? 'استبدال' : 'رفع الملف'}</Text>
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              );
            })}
          </View>
        )}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <PrimaryButton title="التالي — الحساب البنكي" disabled={!allUploaded} onPress={() => router.push('/(provider)/onboarding/bank' as any)} />
        {!allUploaded && <Text style={{ color: Theme.textMuted, textAlign: 'center', fontSize: 11, marginTop: 6 }}>يجب رفع جميع المستندات المطلوبة للمتابعة</Text>}
      </View>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  step: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepN: { color: '#fff', fontWeight: '900', fontSize: 13 },
  docIc: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: Theme.primarySoft, borderRadius: 10 },
  uploadTxt: { color: Theme.primary, fontWeight: '800', fontSize: 12 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
