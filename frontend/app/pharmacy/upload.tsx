import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Image, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Upload as UploadIcon, X, FileText, Sparkles, RotateCcw, ShoppingCart, Send } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/**
 * Prescription upload — OCR + dual destinations.
 * After the AI extracts items, the user picks ONE of:
 *   (A) "Add to Cart"     → each item is autocompleted in the catalog; matched items
 *                            become real cart entries, unmatched ones become custom_item.
 *   (B) "Send to Pharmacy" → image + items[] POSTed to /prescriptions/upload. Backend
 *                            persists the Rx with manual-entry medicines and emits
 *                            a pharmacy review notification.
 * Every state has loading/error feedback. Retries are graceful.
 */
export default function UploadPrescription() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addToCart, addCustomItem } = useApp();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [meta, setMeta] = useState<{ doctor_name?: string; date?: string; diagnosis?: string; confidence?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [adding, setAdding] = useState(false);

  const pick = async (fromCamera: boolean) => {
    setError(null);
    try {
      const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { setError(t('rx.upload.permission_denied')); return; }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      setImageUri(a.uri); setImageB64(a.base64 || null);
      if (a.base64) await runOcr(a.base64);
    } catch (e: any) { setError(e?.message || 'Image pick failed'); }
  };

  const runOcr = async (b64: string) => {
    setAnalyzing(true); setError(null);
    try {
      const res: any = await api.ai.prescriptionOcr(b64);
      if (!res.ok) { setError(res.error || t('imgsearch.no_match')); setItems([]); }
      else { setItems(res.detected_items || []); setMeta({ doctor_name: res.doctor_name, date: res.date, diagnosis: res.diagnosis, confidence: res.confidence }); }
    } catch (e: any) { setError(e?.message || 'OCR failed'); }
    finally { setAnalyzing(false); }
  };

  const removeItem = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i));

  // Action A — Add to Cart (best-effort catalog match per item).
  const addAllToCart = async () => {
    if (!items.length) return;
    setAdding(true);
    try {
      let matchedCount = 0;
      for (const it of items) {
        const name = (it.name_ar || it.name || '').trim();
        if (!name) continue;
        let matched: any = null;
        try {
          const list: any[] = await api.medicines.autocomplete(name);
          matched = (list || [])[0] || null;
        } catch {}
        if (matched) {
          addToCart({ medicine_id: matched.id, name_ar: matched.name_ar, name_en: matched.name_en, price: matched.price || 0, qty: it.quantity || 1, active_ingredient: matched.active_ingredient });
          matchedCount += 1;
        } else {
          addCustomItem({ name_ar: name, name_en: it.name_en, notes: [it.dose, it.frequency, it.duration_days ? `${it.duration_days} يوم` : null].filter(Boolean).join(' • '), active_ingredient: it.active_ingredient, qty: it.quantity || 1 });
        }
      }
      Alert.alert(t('rx.upload.added_n_items', { n: items.length }), matchedCount ? '' : t('cart.review_pending'));
      router.replace('/pharmacy/cart' as any);
    } finally { setAdding(false); }
  };

  // Action B — Send to Pharmacy (creates a Prescription record).
  const sendToPharmacy = async () => {
    if (!imageB64) return;
    setSending(true);
    try {
      await api.prescriptions.upload(imageB64, items);
      Alert.alert(t('rx.upload.success'), t('rx.upload.sent_to_pharmacy'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setSending(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('rx.upload.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 180 }}>
        {!imageUri ? (
          <GlassCard style={{ padding: 20, marginTop: 8 }}>
            <View style={{ alignItems: 'center', paddingVertical: 24 }}>
              <View style={styles.heroIcon}><FileText color={Theme.accent} size={42} /></View>
              <Text style={styles.hero}>{t('rx.upload.title')}</Text>
              <Text style={styles.heroSub}>{t('rx.upload.subtitle')}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable onPress={() => pick(true)} style={({ pressed }) => [styles.bigBtn, { backgroundColor: Theme.primary }, pressed && { opacity: 0.85 }]}>
                <Camera color="#fff" size={20} /><Text style={styles.bigBtnTxt}>{t('rx.upload.take_photo')}</Text>
              </Pressable>
              <Pressable onPress={() => pick(false)} style={({ pressed }) => [styles.bigBtn, { backgroundColor: Theme.accent }, pressed && { opacity: 0.85 }]}>
                <UploadIcon color="#fff" size={20} /><Text style={styles.bigBtnTxt}>{t('rx.upload.choose_image')}</Text>
              </Pressable>
            </View>
          </GlassCard>
        ) : (
          <>
            <GlassCard style={{ padding: 10, marginTop: 6 }}>
              <Image source={{ uri: imageUri }} style={{ width: '100%', height: 220, borderRadius: 14, resizeMode: 'cover' }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  {analyzing ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator color={Theme.primary} size="small" />
                      <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{t('rx.upload.analyzing')}</Text>
                    </View>
                  ) : meta?.confidence != null ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Sparkles color={Theme.accent} size={14} />
                      <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{t('rx.upload.confidence')}: {Math.round((meta.confidence || 0) * 100)}%</Text>
                    </View>
                  ) : null}
                </View>
                <TouchableOpacity onPress={() => { setImageUri(null); setImageB64(null); setItems([]); setMeta(null); setError(null); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <RotateCcw color={Theme.primary} size={14} />
                  <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 12 }}>{t('rx.upload.try_again')}</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>

            {!!error && (
              <GlassCard style={{ padding: 12, marginTop: 10, borderColor: Theme.dangerSoft }}>
                <Text style={{ color: Theme.danger, fontSize: 12 }}>{error}</Text>
              </GlassCard>
            )}

            {!analyzing && items.length === 0 && imageUri && !error && (
              <GlassCard style={{ padding: 14, marginTop: 10 }}>
                <Text style={{ color: Theme.textMuted, fontSize: 13 }}>{t('rx.upload.no_items')}</Text>
              </GlassCard>
            )}

            {items.length > 0 && (
              <>
                <Text style={styles.section}>{t('rx.upload.detected_items')}</Text>
                <GlassCard style={{ padding: 6 }}>
                  {items.map((it, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <View style={styles.itemIcon}><Text style={{ fontSize: 18 }}>💊</Text></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{it.name_ar || it.name}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{[it.dose, it.frequency, it.duration_days ? `${it.duration_days} يوم` : null].filter(Boolean).join(' • ') || (it.active_ingredient || '')}</Text>
                      </View>
                      <TouchableOpacity onPress={() => removeItem(idx)} hitSlop={8}><X color={Theme.danger} size={16} /></TouchableOpacity>
                    </View>
                  ))}
                </GlassCard>
              </>
            )}
          </>
        )}
      </ScrollView>
      {imageUri && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={addAllToCart} disabled={adding || analyzing || !items.length} style={({ pressed }) => [styles.btnPrimary, { backgroundColor: items.length ? Theme.primary : Theme.bgSoft }, pressed && { opacity: 0.85 }]}>
              {adding ? <ActivityIndicator color="#fff" size="small" /> : <ShoppingCart color="#fff" size={16} />}
              <Text style={styles.btnPrimaryTxt}>{adding ? t('cart.placing') : t('rx.upload.add_to_cart')}</Text>
            </Pressable>
            <Pressable onPress={sendToPharmacy} disabled={sending || analyzing || !imageB64} style={({ pressed }) => [styles.btnSecondary, pressed && { opacity: 0.85 }]}>
              {sending ? <ActivityIndicator color={Theme.text} size="small" /> : <Send color={Theme.text} size={16} />}
              <Text style={styles.btnSecondaryTxt}>{sending ? '...' : t('rx.upload.save_send')}</Text>
            </Pressable>
          </View>
          {!items.length && !analyzing && (
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 8, textAlign: 'center' }}>{t('rx.upload.no_items')}</Text>
          )}
        </View>
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  hero: { color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 12 },
  heroSub: { color: Theme.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' },
  heroIcon: { width: 76, height: 76, borderRadius: 24, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
  bigBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
  bigBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: Theme.borderSoft },
  itemIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.97)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  btnPrimary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14 },
  btnPrimaryTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  btnSecondary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.border },
  btnSecondaryTxt: { color: Theme.text, fontWeight: '900', fontSize: 13 },
});
