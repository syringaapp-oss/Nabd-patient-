import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, Alert, Animated, Easing } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { X, Camera as CameraIcon, ScanLine, Search, Pill, Zap, ZapOff, Sparkles, ShoppingBag } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function PharmacyBarcodeScanner() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addCustomItem } = useApp() as any;
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [lookingUp, setLookingUp] = useState(false);
  const [aiSearching, setAiSearching] = useState(false);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [aiMatch, setAiMatch] = useState<any>(null);
  const [torch, setTorch] = useState(false);

  // Animated scan line
  const scanY = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanY, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scanY, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    if (scanning && !lookingUp && !notFound) loop.start();
    return () => loop.stop();
  }, [scanning, lookingUp, notFound]);

  useEffect(() => {
    if (Platform.OS !== 'web' && permission && !permission.granted) {
      requestPermission();
    }
  }, [permission]);

  const lookup = async (code: string) => {
    setLookingUp(true);
    setLastCode(code);
    setNotFound(false);
    setAiMatch(null);
    try {
      // Step 1: catalog match (POST handles binary GS1 separators safely)
      const result: any = await api.medicines.byBarcode(code);
      if (result?.found && result?.medicine?.id) {
        router.replace(`/product/${result.medicine.id}` as any);
        return;
      }
      // Step 2: AI fallback (uses GPT-4o via Emergent LLM Key)
      setAiSearching(true);
      try {
        const ai: any = await api.medicines.barcodeAiLookup(code);
        setAiSearching(false);
        if (ai?.ok && ai?.match) {
          setAiMatch(ai.match);
          return;
        }
      } catch {
        setAiSearching(false);
      }
      setNotFound(true);
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذّر الاستعلام عن الرمز');
      setScanning(true);
    } finally {
      setLookingUp(false);
    }
  };

  const onBarcode = ({ data }: { data: string }) => {
    if (!scanning || lookingUp) return;
    setScanning(false);
    lookup(data);
  };

  const rescan = () => {
    setScanning(true);
    setNotFound(false);
    setLastCode(null);
    setAiMatch(null);
  };

  const addAiMatchToCart = () => {
    if (!aiMatch) return;
    addCustomItem?.({
      name_ar: aiMatch.name_ar || aiMatch.name || aiMatch.name_en || 'منتج من المسح',
      name_en: aiMatch.name_en,
      notes: [aiMatch.active_ingredient && `المادة الفعالة: ${aiMatch.active_ingredient}`, aiMatch.dose && `الجرعة: ${aiMatch.dose}`, aiMatch.manufacturer && `الشركة: ${aiMatch.manufacturer}`, `Barcode: ${lastCode}`].filter(Boolean).join(' • '),
      qty: 1,
    });
    Alert.alert('تمت الإضافة للسلة', `${aiMatch.name_ar || aiMatch.name_en || 'المنتج'} كطلب يدوي. سيتم مراجعته من الصيدلية قبل التأكيد.`, [
      { text: 'متابعة', onPress: () => router.push('/pharmacy/cart' as any) },
      { text: 'مسح آخر', style: 'cancel', onPress: rescan },
    ]);
  };

  const goSearchByName = () => {
    router.replace(`/(tabs)/pharmacy?q=${encodeURIComponent(lastCode || '')}` as any);
  };

  // ===== WEB FALLBACK (no camera) =====
  if (Platform.OS === 'web') {
    return (
      <ScreenGradient>
        <View style={[styles.topWeb, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitleWeb}>امسح رمز الباركود لمنتج</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.center}>
          <View style={styles.icBig}><ScanLine color={Theme.primary} size={36} /></View>
          <Text style={styles.title}>مسح الباركود متاح على الجوال</Text>
          <Text style={styles.sub}>افتح التطبيق على iOS أو Android لمسح باركود المنتجات بالكاميرا.</Text>
          <PrimaryButton title="العودة للبحث بالاسم" onPress={() => router.back()} style={{ marginTop: 18 }} />
        </View>
      </ScreenGradient>
    );
  }

  // ===== PERMISSION REQUEST =====
  if (permission && !permission.granted) {
    return (
      <ScreenGradient>
        <View style={[styles.topWeb, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitleWeb}>امسح رمز الباركود لمنتج</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.center}>
          <View style={styles.icBig}><CameraIcon color={Theme.primary} size={36} /></View>
          <Text style={styles.title}>تحتاج لإذن الكاميرا</Text>
          <Text style={styles.sub}>للسماح بمسح باركود المنتجات والأدوية</Text>
          <PrimaryButton title="السماح بالوصول للكاميرا" onPress={() => requestPermission()} style={{ marginTop: 18 }} />
        </View>
      </ScreenGradient>
    );
  }

  // ===== LOADING PERMISSION =====
  if (!permission) {
    return (
      <ScreenGradient>
        <View style={styles.center}><ActivityIndicator color={Theme.primary} /></View>
      </ScreenGradient>
    );
  }

  // ===== ACTIVE CAMERA SCANNER =====
  const translateY = scanY.interpolate({ inputRange: [0, 1], outputRange: [0, 180] });

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* Full-screen camera */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_e', 'upc_a', 'code128', 'code39', 'code93', 'codabar', 'qr', 'itf14', 'datamatrix', 'pdf417'],
        }}
        onBarcodeScanned={scanning && !lookingUp ? onBarcode : undefined}
      />

      {/* TOP BAR — title + close */}
      <View style={[styles.topOverlay, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtnGlass}><X color="#fff" size={22} /></TouchableOpacity>
        <Text style={styles.topTitle}>امسح رمز الباركود لمنتج</Text>
        <TouchableOpacity onPress={() => setTorch((v) => !v)} style={styles.iconBtnGlass}>
          {torch ? <ZapOff color="#fff" size={22} /> : <Zap color="#fff" size={22} />}
        </TouchableOpacity>
      </View>

      {/* Center scan frame with 4 silver corners + yellow animated scan line */}
      <View style={styles.centerFrame} pointerEvents="none">
        <View style={styles.scanBox}>
          {/* Four silver corners */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          {/* Animated yellow scan line */}
          {scanning && !lookingUp && !notFound && (
            <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} />
          )}
        </View>
      </View>

      {/* Hint below frame */}
      {scanning && !lookingUp && !notFound && (
        <View style={[styles.hintWrap, { bottom: insets.bottom + 60 }]} pointerEvents="none">
          <Text style={styles.hint}>وجّه الكاميرا نحو الباركود أو QR على المنتج</Text>
        </View>
      )}

      {/* Looking up overlay (catalog search) */}
      {lookingUp && !aiSearching && (
        <View style={styles.busyOverlay}>
          <GlassCard style={{ padding: 22, alignItems: 'center', minWidth: 240 }}>
            <ActivityIndicator color={Theme.primary} size="large" />
            <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 12, fontSize: 14 }}>جاري البحث في القاعدة...</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{lastCode}</Text>
          </GlassCard>
        </View>
      )}

      {/* AI fallback in progress */}
      {aiSearching && (
        <View style={styles.busyOverlay}>
          <GlassCard style={{ padding: 22, alignItems: 'center', minWidth: 280 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sparkles color={Theme.accent} size={22} />
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>الذكاء الاصطناعي يبحث...</Text>
            </View>
            <ActivityIndicator color={Theme.accent} style={{ marginTop: 12 }} />
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 8, textAlign: 'center' }}>المنتج غير موجود في قاعدتنا. نتحقق من قواعد البيانات العالمية...</Text>
          </GlassCard>
        </View>
      )}

      {/* AI match found overlay */}
      {aiMatch && !aiSearching && !lookingUp && (
        <View style={styles.busyOverlay}>
          <GlassCard style={{ padding: 18, minWidth: 320, maxWidth: 360 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.icMid, { backgroundColor: Theme.accentSoft }]}><Sparkles color={Theme.accent} size={22} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.accent, fontWeight: '900', fontSize: 11 }}>تم التعرّف بالذكاء الاصطناعي</Text>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15, marginTop: 2 }} numberOfLines={1}>{aiMatch.name_ar || aiMatch.name || aiMatch.name_en || '—'}</Text>
              </View>
            </View>
            <View style={{ marginTop: 12, gap: 4 }}>
              {!!aiMatch.active_ingredient && <Text style={{ color: Theme.textMuted, fontSize: 12 }}><Text style={{ fontWeight: '900' }}>المادة الفعالة:</Text> {aiMatch.active_ingredient}</Text>}
              {!!aiMatch.manufacturer && <Text style={{ color: Theme.textMuted, fontSize: 12 }}><Text style={{ fontWeight: '900' }}>الشركة:</Text> {aiMatch.manufacturer}</Text>}
              {!!aiMatch.dose && <Text style={{ color: Theme.textMuted, fontSize: 12 }}><Text style={{ fontWeight: '900' }}>الجرعة:</Text> {aiMatch.dose}</Text>}
              {!!aiMatch.category && <Text style={{ color: Theme.textMuted, fontSize: 12 }}><Text style={{ fontWeight: '900' }}>الفئة:</Text> {aiMatch.category}</Text>}
              {!!aiMatch.requires_prescription && <Text style={{ color: Theme.warning, fontSize: 11, fontWeight: '900', marginTop: 4 }}>⚠️ يتطلب وصفة طبية</Text>}
              <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 8 }}>الثقة: {Math.round((aiMatch.confidence || 0) * 100)}% • Barcode: {lastCode}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={rescan} style={[styles.actBtn, { backgroundColor: Theme.bgSoft }]}>
                <ScanLine color={Theme.textMuted} size={14} />
                <Text style={{ color: Theme.textMuted, fontWeight: '900', fontSize: 12 }}>مسح آخر</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={addAiMatchToCart} style={[styles.actBtn, { backgroundColor: Theme.primary }]}>
                <ShoppingBag color="#fff" size={14} />
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>إضافة للسلة</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      )}

      {/* Not found overlay (after both catalog AND AI failed) */}
      {notFound && !lookingUp && !aiSearching && !aiMatch && (
        <View style={styles.busyOverlay}>
          <GlassCard style={{ padding: 20, minWidth: 300 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.icMid, { backgroundColor: Theme.warningSoft }]}><Pill color={Theme.warning} size={22} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15 }}>لم يتم العثور على المنتج</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>الكود: {lastCode}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity onPress={goSearchByName} style={[styles.actBtn, { backgroundColor: Theme.primarySoft }]}>
                <Search color={Theme.primary} size={14} />
                <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 12 }}>ابحث بالاسم</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={rescan} style={[styles.actBtn, { backgroundColor: Theme.primary }]}>
                <ScanLine color="#fff" size={14} />
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>مسح مرة أخرى</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      )}
    </View>
  );
}

const SCAN_BOX_SIZE = 280;
const CORNER_SIZE = 38;
const CORNER_THICKNESS = 4;
const CORNER_COLOR = 'rgba(255,255,255,0.85)';
const SCAN_LINE_COLOR = '#F59E0B';

const styles = StyleSheet.create({
  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 10 },
  topTitle: { color: '#fff', fontWeight: '900', fontSize: 15, flex: 1, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  topTitleWeb: { color: Theme.text, fontWeight: '900', fontSize: 16, flex: 1, textAlign: 'center' },
  topWeb: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  iconBtnGlass: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  centerFrame: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  scanBox: { width: SCAN_BOX_SIZE, height: 220, position: 'relative' },
  corner: { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE, borderColor: CORNER_COLOR },
  cornerTL: { top: 0, left: 0, borderTopWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS, borderTopLeftRadius: 14 },
  cornerTR: { top: 0, right: 0, borderTopWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS, borderTopRightRadius: 14 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS, borderBottomLeftRadius: 14 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS, borderBottomRightRadius: 14 },
  scanLine: { position: 'absolute', top: 16, left: 12, right: 12, height: 4, borderRadius: 4, backgroundColor: SCAN_LINE_COLOR, shadowColor: SCAN_LINE_COLOR, shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  hintWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: 32 },
  hint: { color: '#fff', fontWeight: '800', fontSize: 13, textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  icBig: { width: 84, height: 84, borderRadius: 24, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icMid: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18, marginTop: 16, textAlign: 'center' },
  sub: { color: Theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  busyOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.55)' },
  actBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 10 },
});
