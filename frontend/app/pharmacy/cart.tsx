import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Pressable, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { X, Minus, Plus, Trash2, MapPin, CreditCard, Wallet, Crosshair, Plus as PlusIcon, Camera, Stethoscope, AlertCircle, FileText } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { specialtyForMedicine } from '@/src/utils/medicineSpecialty';
import * as ImagePicker from 'expo-image-picker';

/**
 * Cart — production checkout.
 * Sections:
 *   1) Items (catalog + custom)         — qty stepper, remove, custom badge.
 *   2) Missing-medicine helper          — inline form to add a custom item without leaving the cart.
 *   3) Contact information (Guest only) — name + phone, persisted across sessions.
 *   4) Delivery address                 — manual + "use current location" via expo-location.
 *   5) Payment                          — cash/card radio.
 *   6) Totals + Place Order             — disabled when validations fail; clear error reasons.
 * Profile values are persisted via deliveryProfile in AppContext for next time.
 */
export default function Cart() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart, updateQty, removeFromCart, clearCart, user, deliveryProfile, saveDeliveryProfile, addCustomItem, attachPrescriptionToItem, removePrescriptionFromItem } = useApp() as any;

  const isGuest = !user || (user as any).is_guest;

  // Prefill from saved profile, else from logged-in user where possible.
  const [name, setName] = useState(deliveryProfile.name || user?.full_name || '');
  const [phone, setPhone] = useState(deliveryProfile.phone || user?.phone || '');
  const [address, setAddress] = useState(deliveryProfile.address || '');
  const [district, setDistrict] = useState(deliveryProfile.district || '');
  const [city, setCity] = useState(deliveryProfile.city || 'الرياض');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    deliveryProfile.lat && deliveryProfile.lng ? { lat: deliveryProfile.lat, lng: deliveryProfile.lng } : null,
  );
  const [notes, setNotes] = useState(deliveryProfile.notes || '');

  const [payment, setPayment] = useState<'cash' | 'card'>('cash');
  const [placing, setPlacing] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Inline missing-medicine form
  const [showMissing, setShowMissing] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customNotes, setCustomNotes] = useState('');

  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const delivery_fee = cart.items.length ? 15 : 0;
  const total = subtotal + delivery_fee;

  const getGps = async () => {
    setGpsLoading(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { Alert.alert(t('rx.upload.permission_denied')); return; }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      // Reverse geocode (best-effort)
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        if (g) {
          if (!address && g.street) setAddress(`${g.street}${g.streetNumber ? ' ' + g.streetNumber : ''}`);
          if (!district && g.district) setDistrict(g.district);
          if (!city && g.city) setCity(g.city);
        }
      } catch {}
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setGpsLoading(false); }
  };

  const place = async () => {
    if (!cart.items.length) return;
    if (!name.trim()) { Alert.alert(t('cart.guest.name')); return; }
    if (!phone.trim()) { Alert.alert(t('cart.guest.phone')); return; }
    if (!address.trim() && !coords) { Alert.alert(t('cart.needs_location')); return; }

    // Rx-required guard — show modal with 3 options if any item needs a prescription
    const rxItems = cart.items.filter((i) => i.requires_prescription);
    if (rxItems.length > 0) {
      Alert.alert(
        t('rx.guard.title'),
        `${t('cart.has_rx_items', { n: rxItems.length })}\n\n${t('rx.guard.body')}`,
        [
          { text: t('rx.guard.upload'), onPress: () => router.push('/pharmacy/upload' as any) },
          { text: t('rx.guard.consult'), onPress: () => router.push('/(tabs)?service_type=video' as any) },
          { text: t('rx.guard.continue_without'), style: 'destructive', onPress: () => placeOrder() },
        ],
      );
      return;
    }
    placeOrder();
  };

  const placeOrder = async () => {
    setPlacing(true);
    try {
      // Persist profile for next time
      await saveDeliveryProfile({ name, phone, address, district, city, lat: coords?.lat, lng: coords?.lng, notes });

      const order: any = await api.orders.create({
        items: cart.items.map((i) => ({
          medicine_id: i.medicine_id,
          qty: i.qty,
          name_ar: i.name_ar,
          name_en: i.name_en,
          price: i.price,
          custom_item: !!i.custom_item,
          custom_notes: i.custom_notes,
          requires_prescription: !!i.requires_prescription,
          active_ingredient: i.active_ingredient,
        })),
        delivery_address: {
          lat: coords?.lat || 24.7136,
          lng: coords?.lng || 46.6753,
          address: address || t('cart.gps.set'),
          district,
          city,
        },
        contact: { name, phone },
        notes,
        payment_method: payment,
      });
      clearCart();
      router.replace(`/order/${order.id}` as any);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setPlacing(false); }
  };

  const addMissing = () => {
    if (!customName.trim()) return;
    addCustomItem({ name_ar: customName.trim(), notes: customNotes.trim() || undefined, qty: 1 });
    setCustomName(''); setCustomNotes(''); setShowMissing(false);
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('cart.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {cart.items.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon="🛍️" title={t('cart.empty_title')} subtitle={t('cart.empty_subtitle')} ctaText={t('cart.start_shopping')} onCta={() => router.replace('/(tabs)/pharmacy' as any)} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 220 }} keyboardShouldPersistTaps="handled">
            {/* 0) Rx-required global banner */}
            {cart.items.some((i) => i.requires_prescription) && (
              <View style={styles.rxBanner}>
                <AlertCircle color={Theme.warning} size={18} />
                <Text style={styles.rxBannerTxt}>هناك أدوية تحتاج وصفة طبية. اختر أحد الخيارين تحت كل صنف لإكمال الطلب.</Text>
              </View>
            )}
            {/* 1) ITEMS */}
            <Text style={styles.section}>{t('cart.section.items')}</Text>
            <GlassCard style={{ padding: 6 }}>
              {cart.items.map((it) => {
                const isRx = !!it.requires_prescription;
                const onUploadRx = async () => {
                  // SIMPLE DIRECT FLOW: pick image (camera or gallery) → attach to this cart item.
                  // No navigation, no OCR, no extra steps.
                  const pickFromCamera = async () => {
                    const perm = await ImagePicker.requestCameraPermissionsAsync();
                    if (!perm.granted) { Alert.alert('لم يتم منح صلاحية الكاميرا'); return; }
                    const r = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true, mediaTypes: ImagePicker.MediaTypeOptions.Images });
                    if (!r.canceled && r.assets[0]?.base64) {
                      attachPrescriptionToItem(it.medicine_id, r.assets[0].base64);
                    }
                  };
                  const pickFromGallery = async () => {
                    const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, base64: true, mediaTypes: ImagePicker.MediaTypeOptions.Images });
                    if (!r.canceled && r.assets[0]?.base64) {
                      attachPrescriptionToItem(it.medicine_id, r.assets[0].base64);
                    }
                  };
                  Alert.alert('إرفاق صورة الوصفة', `الدواء: ${it.name_ar}`, [
                    { text: 'الكاميرا', onPress: pickFromCamera },
                    { text: 'من المعرض', onPress: pickFromGallery },
                    { text: 'إلغاء', style: 'cancel' },
                  ]);
                };
                const onConsult = () => {
                  // Auto-route to consultations with specialty + service_type filters
                  const match = specialtyForMedicine({ name_ar: it.name_ar, name_en: it.name_en, active_ingredient: (it as any).active_ingredient, category: (it as any).category });
                  const qs = new URLSearchParams({
                    service_type: match.service_type,
                    specialty: match.specialty,
                    available_now: '1',
                    rx_required: '1',
                    medicine_name: it.name_ar,
                  }).toString();
                  router.push(`/(tabs)?${qs}` as any);
                };
                return (
                  <View key={it.medicine_id} style={{ paddingBottom: isRx ? 6 : 0 }}>
                    <View style={styles.row}>
                      <View style={[styles.icon, it.custom_item && { backgroundColor: Theme.warningSoft }]}>
                        {it.custom_image ? <Image source={{ uri: `data:image/jpeg;base64,${it.custom_image}` }} style={{ width: 36, height: 36, borderRadius: 8 }} /> : <Text style={{ fontSize: 22 }}>💊</Text>}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={2} style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{it.name_ar}</Text>
                        {it.custom_item && <View style={styles.customPill}><Text style={styles.customPillTxt}>{t('cart.custom.label')}</Text></View>}
                        {isRx && <View style={[styles.customPill, { backgroundColor: Theme.warningSoft, marginTop: 4 }]}><Text style={[styles.customPillTxt, { color: Theme.warning }]}>تتطلب وصفة طبية</Text></View>}
                        {!!it.custom_notes && <Text numberOfLines={1} style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{it.custom_notes}</Text>}
                        <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13, marginTop: 4 }}>{it.price > 0 ? `${it.price} ${t('common.currency')}` : t('cart.review_pending')}</Text>
                      </View>
                      <View style={styles.qtyBox}>
                        <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty - 1)} hitSlop={8}><Minus color={Theme.text} size={14} /></TouchableOpacity>
                        <Text style={{ color: Theme.text, fontWeight: '900', minWidth: 18, textAlign: 'center' }}>{it.qty}</Text>
                        <TouchableOpacity onPress={() => updateQty(it.medicine_id, it.qty + 1)} hitSlop={8}><Plus color={Theme.text} size={14} /></TouchableOpacity>
                      </View>
                      <TouchableOpacity onPress={() => removeFromCart(it.medicine_id)} hitSlop={8} style={{ marginHorizontal: 6 }}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>
                    </View>
                    {isRx && (
                      it.prescription_image ? (
                        <View style={styles.rxAttachedRow}>
                          <Image source={{ uri: `data:image/jpeg;base64,${it.prescription_image}` }} style={styles.rxThumb} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: Theme.success, fontWeight: '900', fontSize: 12 }}>✓ تم إرفاق الوصفة</Text>
                            <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 2 }}>{it.name_ar}</Text>
                          </View>
                          <TouchableOpacity onPress={onUploadRx} style={[styles.miniBtn2, { backgroundColor: Theme.primarySoft }]}><Text style={{ color: Theme.primary, fontSize: 10, fontWeight: '800' }}>تغيير</Text></TouchableOpacity>
                          <TouchableOpacity onPress={() => removePrescriptionFromItem(it.medicine_id)} style={[styles.miniBtn2, { backgroundColor: Theme.dangerSoft || '#FEE2E2' }]}><Text style={{ color: Theme.danger, fontSize: 10, fontWeight: '800' }}>إزالة</Text></TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.rxActions}>
                          <TouchableOpacity onPress={onUploadRx} style={[styles.rxBtn, { backgroundColor: Theme.primary }]} activeOpacity={0.85}>
                            <Camera color="#fff" size={14} />
                            <Text style={styles.rxBtnTxt}>إرفاق الوصفة</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={onConsult} style={[styles.rxBtn, { backgroundColor: Theme.accent }]} activeOpacity={0.85}>
                            <Stethoscope color="#fff" size={14} />
                            <Text style={styles.rxBtnTxt}>لا أملك وصفة - استشارة</Text>
                          </TouchableOpacity>
                        </View>
                      )
                    )}
                  </View>
                );
              })}
            </GlassCard>

            {/* 2) MISSING MEDICINE HELPER */}
            {!showMissing ? (
              <TouchableOpacity onPress={() => setShowMissing(true)} style={styles.missingBtn}>
                <PlusIcon color={Theme.primary} size={14} />
                <Text style={styles.missingTxt}>{t('cart.missing_med')} <Text style={{ fontWeight: '900' }}>{t('cart.missing_med.add')}</Text></Text>
              </TouchableOpacity>
            ) : (
              <GlassCard style={{ padding: 14, marginTop: 12 }}>
                <Text style={styles.subHead}>{t('cart.missing_med.add')}</Text>
                <TextInput value={customName} onChangeText={setCustomName} placeholder={t('cart.custom.name')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
                <TextInput value={customNotes} onChangeText={setCustomNotes} placeholder={t('cart.custom.notes')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity onPress={() => { setShowMissing(false); setCustomName(''); setCustomNotes(''); }} style={[styles.smallBtn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.text, fontWeight: '800', fontSize: 12 }}>{t('common.cancel')}</Text></TouchableOpacity>
                  <TouchableOpacity onPress={addMissing} disabled={!customName.trim()} style={[styles.smallBtn, { backgroundColor: customName.trim() ? Theme.primary : Theme.border }]}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>{t('common.add')}</Text></TouchableOpacity>
                </View>
              </GlassCard>
            )}

            {/* 3) CONTACT INFO */}
            <Text style={styles.section}>{t('cart.guest.title')}</Text>
            <GlassCard style={{ padding: 14 }}>
              <TextInput value={name} onChangeText={setName} placeholder={t('cart.guest.name')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
              <TextInput value={phone} onChangeText={setPhone} placeholder={t('cart.guest.phone')} placeholderTextColor={Theme.textSubtle} keyboardType="phone-pad" style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
            </GlassCard>

            {/* 4) DELIVERY ADDRESS */}
            <Text style={styles.section}>{t('cart.section.delivery')}</Text>
            <GlassCard style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MapPin color={Theme.primary} size={18} />
                <TextInput value={address} onChangeText={setAddress} placeholder={t('cart.section.delivery')} placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput value={district} onChangeText={setDistrict} placeholder="حي" placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]} />
                <TextInput value={city} onChangeText={setCity} placeholder="مدينة" placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]} />
              </View>
              <Pressable onPress={getGps} disabled={gpsLoading} style={({ pressed }) => [styles.gpsBtn, pressed && { opacity: 0.85 }]}>
                {gpsLoading ? <ActivityIndicator color={Theme.primary} size="small" /> : <Crosshair color={coords ? Theme.success : Theme.primary} size={16} />}
                <Text style={{ color: coords ? Theme.success : Theme.primary, fontWeight: '800', fontSize: 12 }}>{coords ? t('cart.gps.set') : t('cart.gps.use')}</Text>
                {!!coords && <Text style={{ color: Theme.textMuted, fontSize: 11 }}>({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})</Text>}
              </Pressable>
              <TextInput value={notes} onChangeText={setNotes} placeholder={t('cart.delivery_notes')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
            </GlassCard>

            {/* 5) PAYMENT */}
            <Text style={styles.section}>{t('cart.section.payment')}</Text>
            <GlassCard style={{ padding: 6 }}>
              <TouchableOpacity onPress={() => setPayment('cash')} style={[styles.payRow, payment === 'cash' && styles.payRowActive]}>
                <Wallet color={payment === 'cash' ? Theme.primary : Theme.textMuted} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, flex: 1, marginHorizontal: 10 }}>{t('cart.payment.cash')}</Text>
                <View style={[styles.radio, payment === 'cash' && styles.radioActive]} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPayment('card')} style={[styles.payRow, payment === 'card' && styles.payRowActive]}>
                <CreditCard color={payment === 'card' ? Theme.primary : Theme.textMuted} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13, flex: 1, marginHorizontal: 10 }}>{t('cart.payment.card')}</Text>
                <View style={[styles.radio, payment === 'card' && styles.radioActive]} />
              </TouchableOpacity>
            </GlassCard>
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
            <View style={{ marginBottom: 10 }}>
              <Row label={t('common.subtotal')} value={`${subtotal} ${t('common.currency')}`} />
              <Row label={t('common.delivery_fee')} value={`${delivery_fee} ${t('common.currency')}`} />
              <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 6 }} />
              <Row label={t('common.total')} value={`${total} ${t('common.currency')}`} bold />
            </View>
            <PrimaryButton title={placing ? t('cart.placing') : t('cart.checkout_button')} disabled={placing} onPress={place} />
          </View>
        </>
      )}
    </ScreenGradient>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={{ color: bold ? Theme.text : Theme.textMuted, fontWeight: bold ? '900' : '500', fontSize: bold ? 16 : 12 }}>{label}</Text>
      <Text style={{ color: bold ? Theme.primary : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 18 : 12 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  subHead: { color: Theme.text, fontWeight: '900', fontSize: 13, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: Theme.borderSoft },
  icon: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: Theme.bgSoft },
  input: { flex: 1, color: Theme.text, fontSize: 13, paddingVertical: 8 },
  fieldInput: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft, alignSelf: 'flex-start' },
  payRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 10 },
  payRowActive: { backgroundColor: Theme.primarySoft },
  radio: { width: 20, height: 20, borderRadius: 999, borderWidth: 2, borderColor: Theme.border },
  radioActive: { borderColor: Theme.primary, backgroundColor: Theme.primary },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  customPill: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: Theme.warningSoft },
  customPillTxt: { color: Theme.warning, fontSize: 10, fontWeight: '800' },
  missingBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: Theme.primary, borderStyle: 'dashed', backgroundColor: Theme.primarySoft },
  missingTxt: { color: Theme.text, fontSize: 12, fontWeight: '600' },
  smallBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  rxBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: 14, backgroundColor: Theme.warningSoft, borderRadius: 12, borderWidth: 1, borderColor: Theme.warning },
  rxBannerTxt: { color: Theme.text, fontSize: 12, fontWeight: '700', flex: 1 },
  rxActions: { flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 8 },
  rxBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  rxBtnTxt: { color: '#fff', fontSize: 11, fontWeight: '900' },
  rxAttachedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginHorizontal: 10, marginBottom: 8, borderRadius: 12, backgroundColor: Theme.successSoft, borderWidth: 1, borderColor: Theme.success },
  rxThumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#fff' },
  miniBtn2: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
