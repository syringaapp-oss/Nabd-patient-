import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Star, MapPin, Award, Globe, Calendar, Stethoscope, Video, Home as HomeIcon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { LoadingState, ErrorState } from '@/src/components/States';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function DoctorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [doctor, setDoctor] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null); setDoctor(null);
    try { setDoctor(await api.care.doctor(String(id))); }
    catch (e: any) { setError(e?.message || t('common.error')); }
  };
  useEffect(() => { load(); }, [id]);

  if (error) return <ScreenGradient><ErrorState message={error} onRetry={load} /></ScreenGradient>;
  if (!doctor) return <ScreenGradient><LoadingState /></ScreenGradient>;

  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const modes: string[] = doctor.consultation_modes || [];
  const priceRows = [
    modes.includes('clinic') && { key: 'clinic', icon: Stethoscope, label: t('care.modes.clinic'), price: doctor.price_clinic, color: '#10B981' },
    modes.includes('video') && { key: 'video', icon: Video, label: t('care.modes.video'), price: doctor.price_online, color: '#8B5CF6' },
    modes.includes('home') && { key: 'home', icon: HomeIcon, label: t('care.modes.home'), price: doctor.price_home, color: '#0EA5E9' },
  ].filter(Boolean) as any[];

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('care.view_profile')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }}>
        {/* Hero */}
        <GlassCard style={styles.hero}>
          <View style={styles.heroAvatar}><Text style={{ fontSize: 44 }}>👨‍⚕️</Text></View>
          <Text style={styles.heroName} numberOfLines={2}>{doctor.name_ar}</Text>
          <Text style={styles.heroSpec}>{doctor.academic_degree ? t(`degree.${doctor.academic_degree}` as any) + ' · ' : ''}{doctor.specialty}</Text>
          <View style={styles.heroStats}>
            <Stat icon={<Star color="#F59E0B" size={14} fill="#F59E0B" />} value={(doctor.rating ?? 0).toFixed(1)} />
            <View style={styles.statDivider} />
            <Stat icon={<Award color={Theme.primary} size={14} />} value={t('care.experience_years', { n: doctor.years_experience || 0 })} />
            {!!doctor.languages?.length && <>
              <View style={styles.statDivider} />
              <Stat icon={<Globe color={Theme.accent} size={14} />} value={doctor.languages.join(' · ').toUpperCase()} />
            </>}
          </View>
          {/* Mode badges */}
          <View style={styles.heroModes}>
            {modes.map((m) => (
              <View key={m} style={[styles.modeBadge, { backgroundColor: Theme.primarySoft }]}>
                <Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 11 }}>{t(`care.modes.${m}`)}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* About */}
        {!!doctor.bio && (
          <>
            <Text style={styles.section}>{t('care.about')}</Text>
            <GlassCard style={{ padding: 14 }}>
              <Text style={{ color: Theme.text, fontSize: 13, lineHeight: 22 }}>{doctor.bio}</Text>
            </GlassCard>
          </>
        )}

        {/* Hospital */}
        {!!doctor.hospital && (
          <>
            <Text style={styles.section}>{t('care.hospital')}</Text>
            <TouchableOpacity disabled={!doctor.facility_id} onPress={() => doctor.facility_id && router.push(`/care/facility/${doctor.facility_id}` as any)} activeOpacity={0.85}>
              <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <MapPin color={Theme.primary} size={18} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: doctor.facility_id ? Theme.primary : Theme.text, fontWeight: '800', fontSize: 13, textDecorationLine: doctor.facility_id ? 'underline' : 'none' }}>{doctor.hospital}</Text>
                  {!!doctor.city && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{doctor.city}{doctor.district ? ` • ${doctor.district}` : ''}</Text>}
                </View>
              </GlassCard>
            </TouchableOpacity>
          </>
        )}

        {/* Insurance */}
        {doctor.accepts_insurance && !!doctor.accepted_insurance?.length && (
          <>
            <Text style={styles.section}>{t('care.filters.insurance')}</Text>
            <GlassCard style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {doctor.accepted_insurance.map((ins: string) => (
                  <View key={ins} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#10B98115' }}>
                    <Text style={{ color: '#10B981', fontWeight: '800', fontSize: 11 }}>{t(`ins.${ins}` as any) || ins}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          </>
        )}

        {/* Pricing */}
        <Text style={styles.section}>{t('care.pricing')}</Text>
        <View style={{ gap: 8 }}>
          {priceRows.map((p: any) => {
            const Icon = p.icon;
            return (
              <GlassCard key={p.key} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: p.color + '15', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon color={p.color} size={20} />
                </View>
                <Text style={{ flex: 1, color: Theme.text, fontWeight: '800', fontSize: 13 }}>{p.label}</Text>
                <Text style={{ color: p.color, fontWeight: '900', fontSize: 15 }}>{p.price ?? '—'} {t('common.currency')}</Text>
              </GlassCard>
            );
          })}
        </View>

        {/* CTA */}
        <View style={{ marginTop: 24, gap: 10 }}>
          <PrimaryButton
            title={t('care.book_now')}
            icon={<Calendar color="#fff" size={18} />}
            onPress={() => router.push(`/care/booking/${doctor.id}` as any)}
          />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function Stat({ icon, value }: any) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {icon}<Text style={{ color: Theme.text, fontWeight: '800', fontSize: 11 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { paddingHorizontal: 18, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFFcc', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  hero: { padding: 22, alignItems: 'center' },
  heroAvatar: { width: 96, height: 96, borderRadius: 28, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroName: { color: Theme.text, fontWeight: '900', fontSize: 19, textAlign: 'center' },
  heroSpec: { color: Theme.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' },
  statDivider: { width: 1, height: 14, backgroundColor: Theme.borderSoft },
  heroModes: { flexDirection: 'row', gap: 6, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  modeBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 18, marginBottom: 8 },
});
