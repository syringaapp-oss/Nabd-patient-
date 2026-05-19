import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Calendar, Clock, Home, Building2, CheckCircle2, Crosshair } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { BookingPaymentSection, isBookingBlocked, type BookingPaymentValue } from '@/src/components/BookingPaymentSection';
import DateTimePickerField from '@/src/components/DateTimePickerField';
import ShareButton from '@/src/components/ShareButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';
import { useGps, type Geo } from '@/src/hooks/useGps';

export default function LabBooking() {
  const { id, ids: idsParam, provider_account_id: paramProviderId } = useLocalSearchParams<{ id: string; ids?: string; provider_account_id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, deliveryProfile } = useApp();
  const [svc, setSvc] = useState<any>(null);
  const [extraServices, setExtraServices] = useState<any[]>([]);
  const [loc, setLoc] = useState<'home' | 'facility'>('home');
  const [whenAt, setWhenAt] = useState<Date>(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; });
  const [name, setName] = useState(user?.full_name || deliveryProfile.name || '');
  const [phone, setPhone] = useState(user?.phone || deliveryProfile.phone || '');
  const [address, setAddress] = useState(deliveryProfile.address || '');
  const [geo, setGeo] = useState<Geo | null>(deliveryProfile?.lat && deliveryProfile?.lng ? { lat: deliveryProfile.lat, lng: deliveryProfile.lng, city: deliveryProfile.city } : null);
  const [booking, setBooking] = useState(false);
  const [pay, setPay] = useState<BookingPaymentValue>({ payment_method: 'cash', documents: [] });
  const { pick, loading: gpsLoading } = useGps();

  const useCurrentLocation = async () => {
    const g = await pick();
    if (g) {
      setGeo(g);
      setAddress(g.formatted || `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}`);
    }
  };

  useEffect(() => { (async () => { try { setSvc(await api.labs.one(String(id))); } catch {} })(); }, [id]);

  // Multi-test support: load additional services if `?ids=` is provided
  useEffect(() => {
    if (!idsParam) return;
    const extras = String(idsParam).split(',').filter(x => x && x !== String(id));
    if (!extras.length) return;
    Promise.all(extras.map(eid => api.labs.one(eid).catch(() => null))).then(list => setExtraServices(list.filter(Boolean)));
  }, [idsParam, id]);

  const allServices = svc ? [svc, ...extraServices] : [];
  const baseTotal = allServices.reduce((s, x: any) => s + (x?.price || 0), 0);

  if (!svc) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  const totalPrice = baseTotal + (loc === 'home' ? 25 : 0);

  const book = async () => {
    if (!name.trim()) { Alert.alert(t('cart.guest.name')); return; }
    if (!phone.trim()) { Alert.alert(t('cart.guest.phone')); return; }
    if (loc === 'home' && !address.trim()) { Alert.alert(t('cart.needs_location')); return; }
    if (isBookingBlocked(pay, loc === 'home')) { Alert.alert('مستندات مطلوبة', 'الحجز المنزلي بالتأمين يحتاج طلب طبيب أو اعتماد تأمين'); return; }
    setBooking(true);
    try {
      const res: any = await api.labs.book({
        items: allServices.map((x: any) => ({ service_id: x.id })),
        scheduled_at: whenAt.toISOString(),
        location_type: loc,
        ...(paramProviderId ? { provider_account_id: String(paramProviderId) } : {}),
        address: loc === 'home' ? {
          address,
          lat: geo?.lat ?? deliveryProfile.lat,
          lng: geo?.lng ?? deliveryProfile.lng,
          city: geo?.city ?? deliveryProfile.city,
          district: geo?.district,
        } : undefined,
        contact: { name, phone },
        payment_method: pay.payment_method,
        insurance_provider: pay.insurance_provider,
        insurance_member_id: pay.insurance_member_id,
        documents: pay.documents,
      });
      const newId = res?.id || res?.booking?.id;
      if (newId) {
        router.replace(`/tracking/lab/${newId}` as any);
      } else {
        Alert.alert(t('labs.booking.success'));
        router.replace('/(tabs)/labs' as any);
      }
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setBooking(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('labs.booking.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        <GlassCard style={{ padding: 16, marginTop: 4 }}>
          <Text style={styles.svcName}>{svc.name_ar}</Text>
          {!!svc.name_en && <Text style={styles.svcNameEn}>{svc.name_en}</Text>}
          {!!svc.short_code && <Text style={styles.svcCode}>{svc.short_code}</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            <View style={styles.chip}><Clock color={Theme.textMuted} size={12} /><Text style={styles.chipTxt}>{t('labs.turnaround', { h: svc.turnaround_hours })}</Text></View>
            {svc.fasting_required && <View style={[styles.chip, { backgroundColor: Theme.warningSoft }]}><Text style={[styles.chipTxt, { color: Theme.warning }]}>{t('labs.fasting_hours', { n: svc.fasting_hours || 8 })}</Text></View>}
            {svc.is_package && <View style={[styles.chip, { backgroundColor: Theme.primarySoft }]}><Text style={[styles.chipTxt, { color: Theme.primary }]}>{t('labs.section.packages')}</Text></View>}
          </View>
          {!!(svc.included_services && svc.included_services.length) && (
            <View style={{ marginTop: 10 }}>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginBottom: 4 }}>تشمل: {svc.included_services.length} فحص</Text>
              <Text style={{ color: Theme.text, fontSize: 12 }}>{svc.included_services.join(' • ')}</Text>
            </View>
          )}
        </GlassCard>

        {!!(svc.preparation_ar && svc.preparation_ar.length) && (
          <GlassCard style={{ padding: 14, marginTop: 12 }}>
            <Text style={styles.section}>{t('labs.booking.preparation')}</Text>
            {svc.preparation_ar.map((p: string, i: number) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 3 }}>
                <CheckCircle2 color={Theme.primary} size={14} />
                <Text style={{ color: Theme.text, fontSize: 12, flex: 1 }}>{p}</Text>
              </View>
            ))}
          </GlassCard>
        )}

        {/* Location */}
        <Text style={styles.section}>المكان</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => setLoc('home')} style={({ pressed }) => [styles.locBtn, loc === 'home' && styles.locActive, pressed && { opacity: 0.85 }]}>
            <Home color={loc === 'home' ? Theme.primary : Theme.textMuted} size={20} />
            <Text style={[styles.locTxt, loc === 'home' && { color: Theme.primary }]}>{t('labs.action.home_visit')}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 10 }}>+25 {t('common.currency')}</Text>
          </Pressable>
          <Pressable onPress={() => setLoc('facility')} style={({ pressed }) => [styles.locBtn, loc === 'facility' && styles.locActive, pressed && { opacity: 0.85 }]}>
            <Building2 color={loc === 'facility' ? Theme.primary : Theme.textMuted} size={20} />
            <Text style={[styles.locTxt, loc === 'facility' && { color: Theme.primary }]}>{t('labs.action.facility_visit')}</Text>
          </Pressable>
        </View>

        {/* Date & Time using NATIVE pickers */}
        <Text style={styles.section}>{t('labs.booking.choose_date')}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.4 }}><DateTimePickerField mode="date" value={whenAt} onChange={setWhenAt} minimumDate={new Date()} maximumDate={new Date(Date.now() + 90 * 86400 * 1000)} label="اختر التاريخ" /></View>
          <View style={{ flex: 1 }}><DateTimePickerField mode="time" value={whenAt} onChange={setWhenAt} label="اختر الوقت" /></View>
        </View>

        {/* Contact */}
        <Text style={styles.section}>{t('cart.guest.title')}</Text>
        <GlassCard style={{ padding: 14 }}>
          <TextInput value={name} onChangeText={setName} placeholder={t('cart.guest.name')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
          <TextInput value={phone} onChangeText={setPhone} placeholder={t('cart.guest.phone')} placeholderTextColor={Theme.textSubtle} keyboardType="phone-pad" style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
          {loc === 'home' && (
            <>
              <TextInput value={address} onChangeText={setAddress} placeholder={t('cart.section.delivery')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
              <TouchableOpacity onPress={useCurrentLocation} disabled={gpsLoading} style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.primarySoft }}>
                {gpsLoading ? <ActivityIndicator size="small" color={Theme.primary} /> : <Crosshair color={Theme.primary} size={16} />}
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 13 }}>{gpsLoading ? (t('gps.fetching') || 'جاري تحديد الموقع...') : (t('cart.gps.use') || 'استخدم موقعي الحالي')}</Text>
              </TouchableOpacity>
              {!!geo && (
                <View style={{ marginTop: 6, padding: 8, borderRadius: 8, backgroundColor: Theme.successSoft }}>
                  <Text style={{ color: Theme.success, fontSize: 11, fontWeight: '700' }}>📍 {geo.formatted || `${geo.lat.toFixed(5)}, ${geo.lng.toFixed(5)}`}</Text>
                </View>
              )}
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
        <PrimaryButton title={booking ? t('cart.placing') : t('labs.booking.confirm')} onPress={book} disabled={booking} />
      </View>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 20 },
  svcNameEn: { color: Theme.textMuted, fontSize: 13, marginTop: 2 },
  svcCode: { color: Theme.primary, fontSize: 12, fontWeight: '800', marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: Theme.bgSoft },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  locBtn: { flex: 1, padding: 14, borderRadius: 14, backgroundColor: '#fff', borderWidth: 2, borderColor: Theme.borderSoft, alignItems: 'center', gap: 4 },
  locActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  locTxt: { color: Theme.text, fontWeight: '800', fontSize: 13 },
  fieldInput: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
