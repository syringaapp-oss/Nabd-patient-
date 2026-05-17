import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Platform } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Stethoscope, Video, Home as HomeIcon, Calendar, Clock, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, ErrorState, EmptyState } from '@/src/components/States';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

type ServiceType = 'clinic' | 'video' | 'home';

/**
 * Booking wizard — 3 steps:
 * 1. Service type (clinic/video/home — filtered by doctor's capabilities)
 * 2. Date + time slot
 * 3. Confirm (notes, symptoms, address-if-home) → create appointment
 */
export default function Booking() {
  const { doctorId } = useLocalSearchParams<{ doctorId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [doctor, setDoctor] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceType, setServiceType] = useState<ServiceType | null>(null);
  const [dayOffset, setDayOffset] = useState(0); // 0=today,1=tomorrow,...6
  const [slotsData, setSlotsData] = useState<any | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Load doctor
  useEffect(() => {
    api.care.doctor(String(doctorId))
      .then((d: any) => {
        setDoctor(d);
        const modes = d.consultation_modes || [];
        // Pre-pick service if only one mode
        if (modes.length === 1) setServiceType(modes[0]);
      })
      .catch((e) => setError(e?.message || t('common.error')));
  }, [doctorId]);

  // Load slots when serviceType + day change
  useEffect(() => {
    if (!serviceType || step < 2) return;
    setSlotsData(null);
    const date = new Date(); date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + dayOffset);
    const dateStr = date.toISOString().substring(0, 10);
    api.care.slots(String(doctorId), dateStr, serviceType)
      .then(setSlotsData)
      .catch((e) => setSlotsData({ slots: [], reason: e?.message }));
  }, [serviceType, dayOffset, step, doctorId]);

  if (error) return <ScreenGradient><ErrorState message={error} /></ScreenGradient>;
  if (!doctor) return <ScreenGradient><LoadingState /></ScreenGradient>;

  const modes: ServiceType[] = doctor.consultation_modes || [];
  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const priceMap: any = { clinic: doctor.price_clinic, video: doctor.price_online, home: doctor.price_home };
  const totalPrice = serviceType ? priceMap[serviceType] : null;

  const goNext = () => {
    if (step === 1 && !serviceType) return;
    if (step === 2 && !pickedSlot) return;
    if (step === 3 && serviceType === 'home' && !address.trim()) {
      Alert.alert(t('common.error'), t('book.address_label')); return;
    }
    setStep((s) => Math.min(4, (s + 1)) as any);
  };
  const goBack = () => {
    if (step === 1) { router.back(); return; }
    setStep((s) => Math.max(1, (s - 1)) as any);
  };

  const submit = async () => {
    if (!serviceType || !pickedSlot) return;
    setSubmitting(true);
    try {
      const body: any = {
        doctor_id: doctor.id,
        service_type: serviceType,
        slot_start: pickedSlot,
        patient_notes: notes.trim() || undefined,
        symptoms: symptoms.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (serviceType === 'home') body.visit_location = { lat: 24.7136, lng: 46.6753, address: address.trim() };
      await api.care.appointments.create(body);
      setStep(4);
    } catch (e: any) {
      const msg = e?.message?.includes('slot_already_booked') ? t('book.error_slot_taken') : e?.message || t('common.error');
      Alert.alert(t('common.error'), msg);
    } finally { setSubmitting(false); }
  };

  // Final success
  if (step === 4) {
    return (
      <ScreenGradient>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
          <GlassCard style={{ padding: 32, alignItems: 'center' }}>
            <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: Theme.successSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
              <CheckCircle2 color={Theme.success} size={56} />
            </View>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 20, textAlign: 'center' }}>{t('book.success_title')}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>{t('book.success_sub')}</Text>
            <View style={{ width: '100%', marginTop: 24, gap: 8 }}>
              <PrimaryButton title={t('appts.title')} onPress={() => router.replace('/care/appointments' as any)} />
              <TouchableOpacity onPress={() => router.replace('/(tabs)' as any)}>
                <Text style={{ color: Theme.primary, textAlign: 'center', fontSize: 13, fontWeight: '800', paddingVertical: 10 }}>{t('tab.consultations')}</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      </ScreenGradient>
    );
  }

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={goBack} style={styles.backBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('book.title')}</Text>
        <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 12 }}>{step}/3</Text>
      </View>

      {/* Progress */}
      <View style={styles.progress}>
        {[1, 2, 3].map((s) => <View key={s} style={[styles.progressDot, s <= step && { backgroundColor: Theme.primary }]} />)}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }} keyboardShouldPersistTaps="handled">
        {/* Doctor summary */}
        <GlassCard style={styles.docSummary}>
          <View style={styles.docAvatar}><Text style={{ fontSize: 26 }}>👨‍⚕️</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }} numberOfLines={1}>{doctor.name_ar}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>{doctor.specialty}</Text>
          </View>
        </GlassCard>

        {/* STEP 1: service type */}
        {step === 1 && (
          <>
            <Text style={styles.section}>{t('book.step.service')}</Text>
            <View style={{ gap: 10 }}>
              {modes.map((m) => {
                const Icon = m === 'clinic' ? Stethoscope : m === 'video' ? Video : HomeIcon;
                const color = m === 'clinic' ? '#10B981' : m === 'video' ? '#8B5CF6' : '#0EA5E9';
                const price = priceMap[m];
                const active = serviceType === m;
                return (
                  <TouchableOpacity key={m} onPress={() => setServiceType(m)} activeOpacity={0.85}>
                    <GlassCard style={[styles.modeCard, active && { borderColor: color, borderWidth: 2 }]}>
                      <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: color + '15', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon color={color} size={22} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{t(`care.service.${m}`)}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 3 }}>{t(`care.service.${m}_desc`)}</Text>
                      </View>
                      <Text style={{ color: color, fontWeight: '900', fontSize: 15 }}>{price ?? '—'} {t('common.currency')}</Text>
                    </GlassCard>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* STEP 2: slot picker */}
        {step === 2 && serviceType && (
          <>
            <Text style={styles.section}>{t('care.select_date')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
              {Array.from({ length: 7 }).map((_, i) => {
                const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
                const active = dayOffset === i;
                return (
                  <TouchableOpacity key={i} onPress={() => { setDayOffset(i); setPickedSlot(null); }} activeOpacity={0.85}
                    style={[styles.dayChip, active && styles.dayChipActive]}>
                    <Text style={[styles.dayChipDay, active && { color: '#fff' }]}>{d.toLocaleDateString(isRTL() ? 'ar-EG' : 'en-US', { weekday: 'short' })}</Text>
                    <Text style={[styles.dayChipDate, active && { color: '#fff' }]}>{d.getDate()}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.section}>{t('care.select_time')}</Text>
            {!slotsData ? <ActivityIndicator color={Theme.primary} /> :
             slotsData.slots.length === 0 ? (
              <GlassCard style={{ padding: 18 }}>
                <EmptyState icon="📅" title={slotsData.reason === 'closed' ? t('care.closed_today') : t('care.no_slots')} />
              </GlassCard>
             ) : (
              <View style={styles.slotsGrid}>
                {slotsData.slots.map((s: any) => {
                  const picked = pickedSlot === s.start;
                  return (
                    <TouchableOpacity key={s.start} disabled={!s.available} onPress={() => setPickedSlot(s.start)} activeOpacity={0.85}
                      style={[styles.slotChip, !s.available && styles.slotDisabled, picked && styles.slotPicked]}>
                      <Text style={[styles.slotText, picked && { color: '#fff' }, !s.available && { color: Theme.textSubtle, textDecorationLine: 'line-through' }]}>{s.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
             )}
          </>
        )}

        {/* STEP 3: confirm details */}
        {step === 3 && serviceType && pickedSlot && (
          <>
            <Text style={styles.section}>{t('book.step.details')}</Text>

            <Text style={styles.label}>{t('book.symptoms')}</Text>
            <GlassCard style={{ padding: 10, marginBottom: 10 }}>
              <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} value={symptoms} onChangeText={setSymptoms} placeholder="ألم، حرارة، صداع..." placeholderTextColor={Theme.textMuted} />
            </GlassCard>

            <Text style={styles.label}>{t('book.notes')}</Text>
            <GlassCard style={{ padding: 10, marginBottom: 10 }}>
              <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left', minHeight: 70 }]} value={notes} onChangeText={setNotes} placeholder="..." placeholderTextColor={Theme.textMuted} multiline />
            </GlassCard>

            {serviceType === 'home' && (
              <>
                <Text style={styles.label}>{t('book.address_label')}</Text>
                <GlassCard style={{ padding: 10, marginBottom: 10 }}>
                  <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} value={address} onChangeText={setAddress} placeholder="حي العليا، طريق الملك فهد..." placeholderTextColor={Theme.textMuted} />
                </GlassCard>
              </>
            )}

            <Text style={styles.section}>{t('book.summary')}</Text>
            <GlassCard style={{ padding: 14, gap: 8 }}>
              <SummaryRow k={t('book.doctor')} v={doctor.name_ar} />
              <SummaryRow k={t('book.service')} v={t(`care.service.${serviceType}`)} />
              <SummaryRow k={t('book.datetime')} v={new Date(pickedSlot).toLocaleString(isRTL() ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })} />
              <View style={{ height: 1, backgroundColor: Theme.borderSoft, marginVertical: 4 }} />
              <SummaryRow k={t('book.fee')} v={`${totalPrice} ${t('common.currency')}`} bold />
            </GlassCard>
          </>
        )}
      </ScrollView>

      {/* Bottom CTA */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        {step === 3 ? (
          <PrimaryButton title={t('book.confirm_button')} loading={submitting} onPress={submit} />
        ) : (
          <PrimaryButton title={t('common.next')} onPress={goNext}
            disabled={(step === 1 && !serviceType) || (step === 2 && !pickedSlot)} />
        )}
      </View>
    </ScreenGradient>
  );
}

function SummaryRow({ k, v, bold }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: Theme.textMuted, fontSize: 12 }}>{k}</Text>
      <Text style={{ color: bold ? Theme.primary : Theme.text, fontWeight: bold ? '900' : '700', fontSize: bold ? 15 : 13 }}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { paddingHorizontal: 18, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFFcc', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  progress: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 10 },
  progressDot: { width: 40, height: 4, borderRadius: 999, backgroundColor: Theme.borderSoft },
  docSummary: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  docAvatar: { width: 48, height: 48, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 16, marginBottom: 8 },
  label: { color: Theme.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 6 },
  input: { color: Theme.text, fontSize: 14, padding: 0, ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'none' } as any : {}) },
  modeCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center', minWidth: 60 },
  dayChipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  dayChipDay: { color: Theme.textMuted, fontSize: 10, fontWeight: '700' },
  dayChipDate: { color: Theme.text, fontSize: 18, fontWeight: '900', marginTop: 2 },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, minWidth: 72, alignItems: 'center' },
  slotPicked: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  slotDisabled: { backgroundColor: Theme.bgSoft },
  slotText: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 10, backgroundColor: 'rgba(247,250,252,0.95)', borderTopWidth: 1, borderTopColor: Theme.borderSoft },
});
