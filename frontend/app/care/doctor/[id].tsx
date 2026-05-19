import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform, Alert, Image, LayoutAnimation } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft, ArrowRight, Star, MapPin, Award, Globe, Stethoscope, Video, Home as HomeIcon,
  Share2, MessageCircle, Shield, Clock, Calendar, ChevronDown, ChevronUp, Check, Phone, BadgeCheck,
} from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { shareEntity } from '@/src/utils/share';
import { getPaymentOptions, type PaymentMethod, type ServiceContext } from '@/src/utils/paymentRules';

type ServiceType = 'clinic' | 'video' | 'home';

/**
 * Vezeeta/Sehhaty-class Doctor Profile (Apple Health aesthetic).
 *
 * Single-screen booking — NO wizard:
 *   1. Hero (back/share, photo, name, degree+specialty, rating, hospital)
 *   2. Quick stats row (rating, experience, languages, fees)
 *   3. Service Type switcher (clinic / video / home) → updates price & slots
 *   4. Inline date strip (7 days) + slot grid
 *   5. About + insurances + FAQ (expandable)
 *   6. Floating bottom CTA "Book Now" + chat
 */
export default function DoctorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ArrowRight : ArrowLeft;

  const [doctor, setDoctor] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Inline booking state
  const [serviceType, setServiceType] = useState<ServiceType | null>(null);
  const [dayOffset, setDayOffset] = useState(0);
  const [slotsData, setSlotsData] = useState<any | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [faqOpen, setFaqOpen] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  // Initial load
  const load = async () => {
    setError(null); setDoctor(null);
    try {
      const d: any = await api.care.doctor(String(id));
      setDoctor(d);
      const modes = d.consultation_modes || [];
      const first = modes[0] as ServiceType;
      if (first) setServiceType(first);
    } catch (e: any) { setError(e?.message || t('common.error')); }
  };
  useEffect(() => { load(); }, [id]);

  // Load slots reactively
  useEffect(() => {
    if (!doctor || !serviceType) return;
    setSlotsData(null); setPickedSlot(null);
    const date = new Date(); date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + dayOffset);
    const dateStr = date.toISOString().substring(0, 10);
    api.care.slots(String(id), dateStr, serviceType)
      .then(setSlotsData)
      .catch((e) => setSlotsData({ slots: [], reason: e?.message }));
  }, [doctor, serviceType, dayOffset, id]);

  if (error) return <ScreenGradient><ErrorState message={error} onRetry={load} /></ScreenGradient>;
  if (!doctor || !serviceType) return <ScreenGradient><LoadingState /></ScreenGradient>;

  const modes: ServiceType[] = doctor.consultation_modes || [];
  const priceMap: Record<ServiceType, number | undefined> = {
    clinic: doctor.price_clinic, video: doctor.price_online, home: doctor.price_home,
  };
  const fee = priceMap[serviceType];
  const degreeLabel = doctor.academic_degree ? t(`degree.${doctor.academic_degree}` as any) : '';

  const handleBook = async () => {
    if (!pickedSlot) {
      Alert.alert(t('common.error'), t('care.select_time'));
      return;
    }
    setBooking(true);
    try {
      const body: any = { doctor_id: doctor.id, service_type: serviceType, slot_start: pickedSlot, payment_method: paymentMethod };
      const created: any = await api.care.appointments.create(body);
      const apptId = created?.id || created?.appointment?.id;
      if (apptId) {
        router.replace(`/tracking/consultation/${apptId}` as any);
      } else {
        router.replace(`/care/appointments` as any);
      }
    } catch (e: any) {
      const msg = (e?.message || '').includes('slot_already_booked') ? t('book.error_slot_taken') : e?.message || t('common.error');
      Alert.alert(t('common.error'), msg);
    } finally { setBooking(false); }
  };

  const toggleFaq = (key: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFaqOpen((cur) => (cur === key ? null : key));
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      {/* HEADER */}
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('care.view_profile')}</Text>
        <TouchableOpacity onPress={() => shareEntity({ type: 'doctor', name: doctor.name_ar || doctor.full_name || 'طبيب', id: doctor.id, tagline: doctor.specialty })} style={styles.iconBtn}><Share2 color={Theme.text} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 130 }} showsVerticalScrollIndicator={false}>

        {/* HERO */}
        <GlassCard style={styles.hero}>
          <View style={styles.heroAvatar}>
            <Text style={{ fontSize: 56 }}>{doctor.specialty?.includes('أطفال') ? '👶' : doctor.specialty?.includes('قلب') ? '❤️' : doctor.specialty?.includes('أسنان') ? '🦷' : '👨‍⚕️'}</Text>
            {doctor.license_verified && <View style={styles.verifyBadge}><BadgeCheck color="#fff" size={14} fill={Theme.primary} /></View>}
          </View>
          {/* Degree pill */}
          {!!degreeLabel && (
            <View style={styles.degreePill}>
              <Text style={styles.degreePillText}>{degreeLabel}</Text>
            </View>
          )}
          <Text style={styles.heroName} numberOfLines={2}>{doctor.name_ar}</Text>
          <Text style={styles.heroSpec}>{doctor.specialty}</Text>
          {/* Hospital + city */}
          {!!doctor.hospital && (
            <TouchableOpacity onPress={() => doctor.facility_id && router.push(`/care/facility/${doctor.facility_id}` as any)} disabled={!doctor.facility_id} activeOpacity={0.85}>
              <View style={styles.hospitalRow}>
                <MapPin color={Theme.textMuted} size={13} />
                <Text style={[styles.hospital, doctor.facility_id && { color: Theme.primary, textDecorationLine: 'underline' }]}>{doctor.hospital} · {doctor.city}{doctor.district ? `، ${doctor.district}` : ''}</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Quick stats row */}
          <View style={styles.statsRow}>
            <Stat icon={<Star color="#F59E0B" size={14} fill="#F59E0B" />} value={(doctor.rating ?? 0).toFixed(1)} label="تقييم" />
            <View style={styles.statDiv} />
            <Stat icon={<Award color={Theme.primary} size={14} />} value={`${doctor.years_experience || 0}+`} label="خبرة" />
            <View style={styles.statDiv} />
            <Stat icon={<Globe color={Theme.accent} size={14} />} value={(doctor.languages || ['ar']).map((l: string) => l.toUpperCase()).join('·')} label="لغات" />
            {doctor.accepts_insurance && (<>
              <View style={styles.statDiv} />
              <Stat icon={<Shield color="#10B981" size={14} />} value={t('care.insurance_label')} label="" />
            </>)}
          </View>
        </GlassCard>

        {/* SERVICE TYPE SWITCHER */}
        <Text style={styles.section}>{t('book.step.service')}</Text>
        <View style={styles.serviceRow}>
          {(['clinic', 'video', 'home'] as ServiceType[]).map((m) => {
            const Icon = m === 'clinic' ? Stethoscope : m === 'video' ? Video : HomeIcon;
            const color = m === 'clinic' ? '#10B981' : m === 'video' ? '#8B5CF6' : '#0EA5E9';
            const enabled = modes.includes(m);
            const active = serviceType === m;
            const price = priceMap[m];
            return (
              <TouchableOpacity key={m} disabled={!enabled} onPress={() => { setServiceType(m); setPickedSlot(null); }} activeOpacity={0.85} style={{ flex: 1 }}>
                <View style={[styles.serviceTile, active && { borderColor: color, borderWidth: 2 }, !enabled && { opacity: 0.4 }]}>
                  <View style={[styles.serviceIcon, { backgroundColor: color + '18' }]}>
                    <Icon color={color} size={20} />
                  </View>
                  <Text style={styles.serviceLabel}>{t(`care.modes.${m}`)}</Text>
                  <Text style={[styles.servicePrice, { color: enabled ? color : Theme.textMuted }]}>
                    {enabled && price != null ? `${price} ${t('common.currency')}` : '—'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* INLINE DATE STRIP */}
        <View style={styles.dateHeaderRow}>
          <Text style={styles.section}>{t('care.select_date')}</Text>
          <Text style={styles.feeBadge}>{fee != null ? `${fee} ${t('common.currency')}` : ''}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          {Array.from({ length: 14 }).map((_, i) => {
            const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
            const active = dayOffset === i;
            const labelDay = i === 0 ? 'اليوم' : i === 1 ? 'غداً' : d.toLocaleDateString(isRTL() ? 'ar-EG' : 'en-US', { weekday: 'short' });
            return (
              <TouchableOpacity key={i} onPress={() => setDayOffset(i)} activeOpacity={0.85}
                style={[styles.dayChip, active && styles.dayChipActive]}>
                <Text style={[styles.dayChipDay, active && { color: '#fff' }]}>{labelDay}</Text>
                <Text style={[styles.dayChipDate, active && { color: '#fff' }]}>{d.getDate()}</Text>
                <Text style={[styles.dayChipMonth, active && { color: '#fff' }]}>{d.toLocaleDateString('ar-EG', { month: 'short' })}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* SLOTS */}
        <Text style={[styles.section, { marginTop: 14 }]}>{t('care.select_time')}</Text>
        {!slotsData ? (
          <ActivityIndicator color={Theme.primary} style={{ paddingVertical: 14 }} />
        ) : slotsData.slots.length === 0 ? (
          <GlassCard style={{ padding: 18, alignItems: 'center' }}>
            <Clock color={Theme.textMuted} size={22} />
            <Text style={{ color: Theme.textMuted, fontSize: 13, marginTop: 6, fontWeight: '700' }}>
              {slotsData.reason === 'closed' ? t('care.closed_today') : t('care.no_slots')}
            </Text>
          </GlassCard>
        ) : (
          <View style={styles.slotsGrid}>
            {slotsData.slots.map((s: any) => {
              const picked = pickedSlot === s.start;
              const disabled = !s.available;
              return (
                <TouchableOpacity key={s.start} disabled={disabled} onPress={() => setPickedSlot(s.start)} activeOpacity={0.85}
                  style={[styles.slotChip, disabled && styles.slotDisabled, picked && styles.slotPicked]}>
                  <Text style={[styles.slotText, picked && { color: '#fff' }, disabled && { color: Theme.textSubtle, textDecorationLine: 'line-through' }]}>{s.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* PAYMENT METHOD (rule-driven by service type) */}
        {!!serviceType && (() => {
          const ctx: ServiceContext = serviceType === 'video' ? 'online_consultation' : serviceType === 'home' ? 'home_visit' : 'in_clinic';
          const opts = getPaymentOptions(ctx, { acceptsInsurance: !!doctor.accepts_insurance });
          // Auto-fallback when invalid
          const valid = opts.find(o => o.method === paymentMethod)?.enabled;
          if (!valid) {
            const fb = opts.find(o => o.enabled)?.method;
            if (fb && fb !== paymentMethod) setTimeout(() => setPaymentMethod(fb), 0);
          }
          const labels = { cash: 'نقدي', card: 'بطاقة', insurance: 'تأمين' } as const;
          return (
            <>
              <Text style={styles.section}>طريقة الدفع</Text>
              <GlassCard style={{ padding: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {opts.map(o => {
                    const active = paymentMethod === o.method;
                    return (
                      <TouchableOpacity key={o.method} disabled={!o.enabled}
                        onPress={() => setPaymentMethod(o.method)}
                        style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: active ? Theme.primary : Theme.borderSoft, backgroundColor: active ? Theme.primarySoft : 'transparent', opacity: o.enabled ? 1 : 0.45 }}>
                        <Text style={{ color: active ? Theme.primary : Theme.textMuted, fontSize: 12, fontWeight: '900' }}>{labels[o.method]}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {opts.filter(o => !o.enabled && o.reason).map((o, i) => (
                  <Text key={i} style={{ color: Theme.textMuted, fontSize: 10, marginTop: 6 }}>• {o.reason}</Text>
                ))}
              </GlassCard>
            </>
          );
        })()}

        {/* ABOUT */}
        {!!doctor.bio && (<>
          <Text style={styles.section}>{t('care.about')}</Text>
          <GlassCard style={{ padding: 14 }}><Text style={{ color: Theme.text, fontSize: 13, lineHeight: 22 }}>{doctor.bio}</Text></GlassCard>
        </>)}

        {/* INSURANCE */}
        {doctor.accepts_insurance && !!doctor.accepted_insurance?.length && (<>
          <Text style={styles.section}>{t('care.filters.insurance')}</Text>
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {doctor.accepted_insurance.map((ins: string) => (
                <View key={ins} style={styles.insChip}><Shield color="#10B981" size={10} /><Text style={styles.insChipText}>{t(`ins.${ins}` as any) || ins}</Text></View>
              ))}
            </View>
          </GlassCard>
        </>)}

        {/* REVIEWS SUMMARY */}
        <Text style={styles.section}>التقييمات والمراجعات</Text>
        <GlassCard style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 28 }}>{(doctor.rating ?? 0).toFixed(1)}</Text>
              <View style={{ flexDirection: 'row', gap: 1, marginTop: 3 }}>
                {[1, 2, 3, 4, 5].map((i) => <Star key={i} color="#F59E0B" size={11} fill={i <= Math.round(doctor.rating ?? 0) ? '#F59E0B' : '#fff'} />)}
              </View>
              <Text style={{ color: Theme.textMuted, fontSize: 10, marginTop: 3 }}>على 130+ تقييم</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Bar label="انتظار قصير" value={0.86} />
              <Bar label="مساعد ومتعاون" value={0.94} />
              <Bar label="شرح واضح" value={0.91} />
            </View>
          </View>
        </GlassCard>

        {/* FAQ */}
        <Text style={styles.section}>أسئلة شائعة</Text>
        <View style={{ gap: 8 }}>
          {FAQ.map((f) => (
            <TouchableOpacity key={f.key} onPress={() => toggleFaq(f.key)} activeOpacity={0.85}>
              <GlassCard style={{ padding: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>{f.q}</Text>
                  {faqOpen === f.key ? <ChevronUp color={Theme.primary} size={18} /> : <ChevronDown color={Theme.textMuted} size={18} />}
                </View>
                {faqOpen === f.key && <Text style={{ color: Theme.textMuted, fontSize: 12, lineHeight: 20, marginTop: 8 }}>{f.a(doctor)}</Text>}
              </GlassCard>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* FLOATING BOTTOM CTA */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity onPress={() => Alert.alert('💬', 'الدردشة قريباً')} style={styles.chatBtn} activeOpacity={0.85}>
          <MessageCircle color={Theme.primary} size={20} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleBook} disabled={booking || !pickedSlot} activeOpacity={0.85}
          style={[styles.bookBtn, (!pickedSlot || booking) && { opacity: 0.5 }]}>
          {booking ? <ActivityIndicator color="#fff" /> : (
            <>
              <Calendar color="#fff" size={18} />
              <Text style={styles.bookBtnText}>
                {pickedSlot ? `${t('care.book_now')} · ${new Date(pickedSlot).toLocaleTimeString(isRTL() ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}` : t('care.select_time')}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScreenGradient>
  );
}

function Stat({ icon, value, label }: any) {
  return (
    <View style={{ alignItems: 'center', gap: 3, minWidth: 50 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>{icon}<Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }} numberOfLines={1}>{value}</Text></View>
      {!!label && <Text style={{ color: Theme.textMuted, fontSize: 9, fontWeight: '700' }}>{label}</Text>}
    </View>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{label}</Text>
        <Text style={{ color: Theme.primary, fontSize: 11, fontWeight: '900' }}>{Math.round(value * 100)}%</Text>
      </View>
      <View style={{ height: 6, backgroundColor: Theme.bgSoft, borderRadius: 999, marginTop: 4, overflow: 'hidden' }}>
        <View style={{ height: 6, width: `${Math.round(value * 100)}%`, backgroundColor: Theme.primary, borderRadius: 999 }} />
      </View>
    </View>
  );
}

const FAQ = [
  { key: 'video', q: 'هل يوجد حجز فيديو؟', a: (d: any) => d.consultation_modes?.includes('video') ? `نعم، يقدم الدكتور استشارات فيديو بسعر ${d.price_online} ${t('common.currency')}.` : 'لا، لا يقدم الدكتور استشارات فيديو حالياً.' },
  { key: 'home', q: 'هل توجد زيارة منزلية؟', a: (d: any) => d.consultation_modes?.includes('home') ? `نعم، تتوفر زيارة منزلية بسعر ${d.price_home} ${t('common.currency')}.` : 'لا، لا تتوفر زيارة منزلية حالياً.' },
  { key: 'price', q: 'سعر الكشف؟', a: (d: any) => `سعر زيارة العيادة ${d.price_clinic || '—'} ${t('common.currency')}، الفيديو ${d.price_online || '—'} ${t('common.currency')}، المنزلية ${d.price_home || '—'} ${t('common.currency')}.` },
  { key: 'insurance', q: 'هل يقبل التأمين؟', a: (d: any) => d.accepts_insurance ? `نعم، يقبل: ${(d.accepted_insurance || []).map((x: string) => t(`ins.${x}` as any) || x).join('، ')}` : 'الدكتور لا يقبل تأميناً حالياً.' },
  { key: 'address', q: 'ما عنوان العيادة؟', a: (d: any) => `${d.hospital || ''} - ${d.city || ''}${d.district ? '، ' + d.district : ''}` },
];

const styles = StyleSheet.create({
  topbar: { paddingHorizontal: 18, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#FFFFFFcc', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  hero: { padding: 22, alignItems: 'center', marginBottom: 8 },
  heroAvatar: { width: 112, height: 112, borderRadius: 32, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  verifyBadge: { position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 999, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Theme.primary },
  degreePill: { backgroundColor: Theme.accentSoft, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, marginTop: 14 },
  degreePillText: { color: Theme.accent, fontSize: 11, fontWeight: '900' },
  heroName: { color: Theme.text, fontWeight: '900', fontSize: 21, textAlign: 'center', marginTop: 8 },
  heroSpec: { color: Theme.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center', fontWeight: '700' },
  hospitalRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' },
  hospital: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 6 },
  statDiv: { width: 1, height: 22, backgroundColor: Theme.borderSoft },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 18, marginBottom: 8 },
  serviceRow: { flexDirection: 'row', gap: 8 },
  serviceTile: { padding: 12, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center', minHeight: 96, justifyContent: 'center' },
  serviceIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  serviceLabel: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  servicePrice: { fontWeight: '900', fontSize: 12, marginTop: 4 },
  dateHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feeBadge: { color: Theme.primary, fontWeight: '900', fontSize: 14, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: Theme.primarySoft, borderRadius: 999 },
  dayChip: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center', minWidth: 64 },
  dayChipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  dayChipDay: { color: Theme.textMuted, fontSize: 10, fontWeight: '700' },
  dayChipDate: { color: Theme.text, fontSize: 18, fontWeight: '900', marginTop: 2 },
  dayChipMonth: { color: Theme.textMuted, fontSize: 9, marginTop: 1 },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, minWidth: 76, alignItems: 'center' },
  slotPicked: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  slotDisabled: { backgroundColor: Theme.bgSoft, borderColor: Theme.borderSoft },
  slotText: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  insChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#10B98115' },
  insChipText: { color: '#10B981', fontWeight: '800', fontSize: 11 },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(255,255,255,0.96)', borderTopWidth: 1, borderTopColor: Theme.borderSoft, flexDirection: 'row', gap: 10, alignItems: 'center', ...(Platform.OS === 'web' ? { boxShadow: '0 -8px 24px rgba(15,23,42,0.06)' } as any : { elevation: 8 }) },
  chatBtn: { width: 52, height: 52, borderRadius: 16, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bookBtn: { flex: 1, height: 52, borderRadius: 16, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  bookBtnText: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
