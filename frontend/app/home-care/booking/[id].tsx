import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Calendar, Clock, MapPin, CheckCircle2, Minus, Plus } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function HomeCareBooking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, deliveryProfile } = useApp();
  const [svc, setSvc] = useState<any>(null);
  const [date, setDate] = useState<string>(new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10));
  const [time, setTime] = useState<string>('09:00');
  const [name, setName] = useState(user?.full_name || deliveryProfile?.name || '');
  const [phone, setPhone] = useState(user?.phone || deliveryProfile?.phone || '');
  const [address, setAddress] = useState(deliveryProfile?.address || '');
  const [sessions, setSessions] = useState(1);
  const [notes, setNotes] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => { (async () => { try { setSvc(await api.homeCare.one(String(id))); } catch {} })(); }, [id]);

  if (!svc) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  const total = svc.price * sessions;

  const book = async () => {
    if (!name.trim()) { Alert.alert(t('cart.guest.name')); return; }
    if (!phone.trim()) { Alert.alert(t('cart.guest.phone')); return; }
    if (!address.trim()) { Alert.alert(t('cart.needs_location')); return; }
    setBooking(true);
    try {
      await api.homeCare.book({
        service_id: svc.id,
        scheduled_at: new Date(`${date}T${time}:00`).toISOString(),
        address: { address, lat: deliveryProfile?.lat, lng: deliveryProfile?.lng, city: deliveryProfile?.city },
        contact: { name, phone },
        sessions_count: sessions,
        notes,
        payment_method: 'cash',
      });
      Alert.alert(t('home_care.book.success'));
      router.replace('/(tabs)/home-care' as any);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setBooking(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>{t('home_care.book.title')}</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
          <GlassCard style={{ padding: 16 }}>
            <Text style={styles.svcName}>{svc.name_ar}</Text>
            <Text style={styles.svcDesc}>{svc.name_en}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {(svc.tags || []).map((tg: string) => <View key={tg} style={styles.tag}><Text style={styles.tagTxt}>{tg}</Text></View>)}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 }}>
              <Text style={styles.price}>{svc.price} {t('common.currency')}</Text>
              <Text style={styles.priceUnit}>/ {t(`home_care.duration.${svc.duration}`) || svc.duration}</Text>
            </View>
          </GlassCard>

          {!!(svc.requirements_ar && svc.requirements_ar.length) && (
            <GlassCard style={{ padding: 14, marginTop: 12 }}>
              <Text style={styles.section}>{t('home_care.book.requirements')}</Text>
              {svc.requirements_ar.map((r: string, i: number) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 3 }}>
                  <CheckCircle2 color={Theme.primary} size={14} />
                  <Text style={{ color: Theme.text, fontSize: 12, flex: 1 }}>{r}</Text>
                </View>
              ))}
            </GlassCard>
          )}

          <Text style={styles.section}>{t('home_care.book.sessions')}</Text>
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <TouchableOpacity onPress={() => setSessions(Math.max(1, sessions - 1))} style={styles.qtyBtn}><Minus color={Theme.primary} size={18} /></TouchableOpacity>
              <Text style={{ color: Theme.text, fontSize: 22, fontWeight: '900' }}>{sessions}</Text>
              <TouchableOpacity onPress={() => setSessions(Math.min(30, sessions + 1))} style={styles.qtyBtn}><Plus color={Theme.primary} size={18} /></TouchableOpacity>
            </View>
          </GlassCard>

          <Text style={styles.section}>{t('home_care.book.scheduled')}</Text>
          <GlassCard style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Calendar color={Theme.primary} size={18} />
              <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { flex: 1, textAlign: isRTL() ? 'right' : 'left' }]} />
              <Clock color={Theme.primary} size={18} />
              <TextInput value={time} onChangeText={setTime} placeholder="HH:MM" placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { width: 80, textAlign: isRTL() ? 'right' : 'left' }]} />
            </View>
          </GlassCard>

          <Text style={styles.section}>{t('cart.guest.title')}</Text>
          <GlassCard style={{ padding: 14 }}>
            <TextInput value={name} onChangeText={setName} placeholder={t('cart.guest.name')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
            <TextInput value={phone} onChangeText={setPhone} placeholder={t('cart.guest.phone')} placeholderTextColor={Theme.textSubtle} keyboardType="phone-pad" style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8 }]} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <MapPin color={Theme.primary} size={16} />
              <TextInput value={address} onChangeText={setAddress} placeholder={t('cart.section.delivery')} placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', flex: 1 }]} />
            </View>
            <TextInput value={notes} onChangeText={setNotes} placeholder={t('health.add.notes')} placeholderTextColor={Theme.textSubtle} multiline style={[styles.fieldInput, { textAlign: isRTL() ? 'right' : 'left', marginTop: 8, minHeight: 60 }]} />
          </GlassCard>
        </ScrollView>
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ color: Theme.textMuted, fontSize: 13, fontWeight: '600' }}>{t('common.total')}</Text>
            <Text style={{ color: Theme.primary, fontSize: 18, fontWeight: '900' }}>{total} {t('common.currency')}</Text>
          </View>
          <PrimaryButton title={booking ? t('cart.placing') : t('home_care.book.confirm')} onPress={book} disabled={booking} />
        </View>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 20 },
  svcDesc: { color: Theme.textMuted, fontSize: 13, marginTop: 2 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: Theme.primarySoft },
  tagTxt: { color: Theme.primary, fontSize: 10, fontWeight: '700' },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 22 },
  priceUnit: { color: Theme.textMuted, fontSize: 12 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  fieldInput: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  qtyBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.primarySoft },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
