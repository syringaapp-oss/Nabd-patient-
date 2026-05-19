import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Pressable, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { X, Home, Building2, CheckCircle2, Crosshair, FileUp, Trash2, Scan, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { BookingPaymentSection, isBookingBlocked, type BookingPaymentValue } from '@/src/components/BookingPaymentSection';
import DateTimePickerField from '@/src/components/DateTimePickerField';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { useGps, type Geo } from '@/src/hooks/useGps';

export default function RadiologyBooking() {
  const { id, ids: idsParam, provider_account_id: paramProviderId } = useLocalSearchParams<{ id: string; ids?: string; provider_account_id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, deliveryProfile } = useApp();
  const [svc, setSvc] = useState<any>(null);
  const [extraServices, setExtraServices] = useState<any[]>([]);
  const [loc, setLoc] = useState<'home' | 'facility'>('facility');
  const [whenAt, setWhenAt] = useState<Date>(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; });
  const [name, setName] = useState(user?.full_name || deliveryProfile.name || '');
  const [phone, setPhone] = useState(user?.phone || deliveryProfile.phone || '');
  const [address, setAddress] = useState(deliveryProfile.address || '');
  const [geo, setGeo] = useState<Geo | null>(deliveryProfile?.lat && deliveryProfile?.lng ? { lat: deliveryProfile.lat, lng: deliveryProfile.lng, city: deliveryProfile.city } : null);
  const [instructions, setInstructions] = useState('');
  const [referral, setReferral] = useState<{ name?: string; mime?: string; base64?: string; uri?: string } | null>(null);
  const [booking, setBooking] = useState(false);
  const [pay, setPay] = useState<BookingPaymentValue>({ payment_method: 'cash', documents: [] });
  const { pick, loading: gpsLoading } = useGps();

  const useCurrentLocation = async () => {
    const g = await pick();
    if (g) { setGeo(g); setAddress(g.formatted || `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}`); }
  };

  const pickReferral = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert(t('rx.upload.permission_denied') || 'رفض الإذن'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      setReferral({ name: a.fileName || `referral-${Date.now()}.jpg`, mime: a.mimeType || 'image/jpeg', base64: a.base64 || undefined, uri: a.uri });
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
  };

  useEffect(() => { (async () => { try { setSvc(await api.radiology.one(String(id))); } catch {} })(); }, [id]);

  useEffect(() => {
    if (!idsParam) return;
    const extras = String(idsParam).split(',').filter(x => x && x !== String(id));
    if (!extras.length) return;
    Promise.all(extras.map(eid => api.radiology.one(eid).catch(() => null))).then(list => setExtraServices(list.filter(Boolean)));
  }, [idsParam, id]);

  const allServices = svc ? [svc, ...extraServices] : [];
  const baseTotal = allServices.reduce((s, x: any) => s + (x?.price || 0), 0);

  if (!svc) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  const totalPrice = baseTotal + (loc === 'home' ? 50 : 0);
  const needsReferral = allServices.some((x: any) => !!x.requires_referral);

  const book = async () => {
    if (!name.trim()) { Alert.alert(t('cart.guest.name')); return; }
    if (!phone.trim()) { Alert.alert(t('cart.guest.phone')); return; }
    if (loc === 'home' && !address.trim()) { Alert.alert(t('cart.needs_location')); return; }
    if (needsReferral && !referral) { Alert.alert('هذه الأشعة تتطلب تحويل طبي', 'يرجى إرفاق التحويل أو الوصفة الطبية قبل الحجز'); return; }
    if (isBookingBlocked(pay, loc === 'home')) { Alert.alert('مستندات مطلوبة', 'الحجز المنزلي بالتأمين يحتاج طلب طبيب أو اعتماد تأمين'); return; }
    setBooking(true);
    try {
      const res: any = await api.radiology.book({
        items: allServices.map((x: any) => ({ service_id: x.id })),
        scheduled_at: whenAt.toISOString(),
        location_type: loc,
        ...(paramProviderId ? { provider_account_id: String(paramProviderId) } : {}),
        address: loc === 'home' ? { address, lat: geo?.lat ?? deliveryProfile.lat, lng: geo?.lng ?? deliveryProfile.lng, city: geo?.city ?? deliveryProfile.city, district: geo?.district } : undefined,
        contact: { name, phone },
        instructions,
        referral: referral ? { name: referral.name, mime: referral.mime, base64: referral.base64 } : undefined,
        payment_method: pay.payment_method,
        insurance_provider: pay.insurance_provider,
        insurance_member_id: pay.insurance_member_id,
        documents: pay.documents,
      });
      const newId = res?.id || res?.booking?.id;
      if (newId) {
        router.replace(`/tracking/radiology/${newId}` as any);
      } else {
        Alert.alert('تم الحجز بنجاح', `رقم المتابعة: ${res?.tracking_id || ''}`);
        router.replace('/(tabs)/labs' as any);
      }
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
    finally { setBooking(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>حجز أشعة</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        <GlassCard style={{ padding: 16, marginTop: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={styles.icBox}><Scan color={Theme.primary} size={26} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.svcName}>{svc.name_ar}</Text>
              {!!svc.name_en && <Text style={styles.svcNameEn}>{svc.name_en}</Text>}
              {!!svc.modality && <Text style={styles.svcCode}>{String(svc.modality).toUpperCase()} • {svc.body_part || ''}</Text>}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {svc.contrast_required && <View style={[styles.chip, { backgroundColor: Theme.warningSoft }]}><Text style={[styles.chipTxt, { color: Theme.warning }]}>صبغة مطلوبة</Text></View>}
            {svc.fasting_required && <View style={[styles.chip, { backgroundColor: Theme.warningSoft }]}><Text style={[styles.chipTxt, { color: Theme.warning }]}>صيام {svc.fasting_hours || 6} ساعات</Text></View>}
            {needsReferral && <View style={[styles.chip, { backgroundColor: Theme.primarySoft }]}><Text style={[styles.chipTxt, { color: Theme.primary }]}>تحويل مطلوب</Text></View>}
            <View style={styles.chip}><Text style={styles.chipTxt}>التقرير خلال {svc.turnaround_hours} ساعة</Text></View>
          </View>
        </GlassCard>

        {needsReferral && (
          <View style={styles.banner}><AlertTriangle color={Theme.warning} size={16} /><Text style={styles.bannerTxt}>هذه الأشعة تتطلب تحويل أو وصفة طبية معتمدة</Text></View>
        )}

        {/* Location */}
        <Text style={styles.section}>مكان الفحص</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {svc.home_visit_supported && (
            <Pressable onPress={() => setLoc('home')} style={({ pressed }) => [styles.locBtn, loc === 'home' && styles.locActive, pressed && { opacity: 0.85 }]}>
              <Home color={loc === 'home' ? Theme.primary : Theme.textMuted} size={20} />
              <Text style={[styles.locTxt, loc === 'home' && { color: Theme.primary }]}>زيارة منزلية</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 10 }}>+50 {t('common.currency')}</Text>
            </Pressable>
          )}
          <Pressable onPress={() => setLoc('facility')} style={({ pressed }) => [styles.locBtn, loc === 'facility' && styles.locActive, pressed && { opacity: 0.85 }]}>
            <Building2 color={loc === 'facility' ? Theme.primary : Theme.textMuted} size={20} />
            <Text style={[styles.locTxt, loc === 'facility' && { color: Theme.primary }]}>في المركز</Text>
          </Pressable>
        </View>

        {/* Date & Time */}
        <Text style={styles.section}>التاريخ والوقت</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.4 }}><DateTimePickerField mode="date" value={whenAt} onChange={setWhenAt} minimumDate={new Date()} maximumDate={new Date(Date.now() + 90 * 86400 * 1000)} label="اختر التاريخ" /></View>
          <View style={{ flex: 1 }}><DateTimePickerField mode="time" value={whenAt} onChange={setWhenAt} label="اختر الوقت" /></View>
        </View>

        {/* Referral upload */}
        <Text style={styles.section}>رفع تحويل/وصفة طبية{needsReferral ? ' — مطلوب' : ' (اختياري)'}</Text>
        {referral ? (
          <GlassCard style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {referral.uri ? <Image source={{ uri: referral.uri }} style={{ width: 56, height: 56, borderRadius: 10 }} /> : <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><FileUp color={Theme.primary} size={22} /></View>}
            <Text style={{ flex: 1, color: Theme.text, fontWeight: '700' }} numberOfLines={1}>{referral.name}</Text>
            <TouchableOpacity onPress={() => setReferral(null)} hitSlop={10}><Trash2 color={Theme.danger} size={18} /></TouchableOpacity>
          </GlassCard>
        ) : (
          <TouchableOpacity onPress={pickReferral} activeOpacity={0.85}>
            <GlassCard style={{ padding: 14, borderStyle: 'dashed', borderWidth: 1.5, borderColor: Theme.primary, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <FileUp color={Theme.primary} size={20} />
              <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 13 }}>اضغط لإرفاق صورة من التحويل أو الوصفة</Text>
            </GlassCard>
          </TouchableOpacity>
        )}

        {/* Instructions */}
        <Text style={styles.section}>أعراض أو ملاحظات (اختياري)</Text>
        <GlassCard style={{ padding: 8 }}>
          <TextInput value={instructions} onChangeText={setInstructions} placeholder="اوصف الأعراض أو التفاصيل المهمة للمختص..." placeholderTextColor={Theme.textSubtle} multiline numberOfLines={3} style={[styles.fieldInput, { minHeight: 80, textAlignVertical: 'top', textAlign: isRTL() ? 'right' : 'left' }]} />
        </GlassCard>

        {/* Contact */}
        <Text style={styles.section}>بيانات التواصل</Text>
        <GlassCard style={{ padding: 14 }}>
          <TextInput value={name} onChangeText={setName} placeholder={t('cart.guest.name')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
          <TextInput value={phone} onChangeText={setPhone} placeholder={t('cart.guest.phone')} placeholderTextColor={Theme.textSubtle} keyboardType="phone-pad" style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
          {loc === 'home' && (
            <>
              <TextInput value={address} onChangeText={setAddress} placeholder={t('cart.section.delivery')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
              <TouchableOpacity onPress={useCurrentLocation} disabled={gpsLoading} style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.primarySoft }}>
                {gpsLoading ? <ActivityIndicator size="small" color={Theme.primary} /> : <Crosshair color={Theme.primary} size={16} />}
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 13 }}>{gpsLoading ? 'جاري تحديد الموقع...' : 'استخدم موقعي الحالي'}</Text>
              </TouchableOpacity>
            </>
          )}
        </GlassCard>

        <GlassCard style={{ padding: 14, marginTop: 12 } as any}>
          <BookingPaymentSection isHome={loc === 'home'} value={pay} onChange={setPay} serviceContext={loc === 'home' ? 'home_visit' : 'in_clinic'} />
        </GlassCard>
      </ScrollView>
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ color: Theme.textMuted, fontSize: 13, fontWeight: '600' }}>{t('common.total')}</Text>
          <Text style={{ color: Theme.primary, fontSize: 18, fontWeight: '900' }}>{totalPrice} {t('common.currency')}</Text>
        </View>
        <PrimaryButton title={booking ? 'جاري حفظ الحجز...' : 'تأكيد الحجز'} onPress={book} disabled={booking} />
      </View>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 56, height: 56, borderRadius: 16, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  svcNameEn: { color: Theme.textMuted, fontSize: 12, marginTop: 2 },
  svcCode: { color: Theme.primary, fontSize: 11, fontWeight: '800', marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: Theme.bgSoft },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  locBtn: { flex: 1, padding: 14, borderRadius: 14, backgroundColor: '#fff', borderWidth: 2, borderColor: Theme.borderSoft, alignItems: 'center', gap: 4 },
  locActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  locTxt: { color: Theme.text, fontWeight: '800', fontSize: 13 },
  fieldInput: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginTop: 10, borderRadius: 10, backgroundColor: Theme.warningSoft, borderWidth: 1, borderColor: Theme.warning },
  bannerTxt: { color: Theme.warning, fontSize: 12, fontWeight: '700', flex: 1, lineHeight: 17 },
});
