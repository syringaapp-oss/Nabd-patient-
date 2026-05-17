import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, Stethoscope, Video, Home as HomeIcon, Star, MapPin, Bell, Calendar, Clock, CheckCircle2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState, LoadingState, ErrorState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/**
 * CONSULTATIONS TAB (DEFAULT HOME)
 * Layout (locked):
 *   1. Header with greeting + notifications
 *   2. Global health search bar
 *   3. 3 service-type cards (Clinic / Video / Home)
 *   4. Quick filter pills (available_today / top_rated / experience / price_low)
 *   5. Specialty horizontal strip
 *   6. Doctor list (server-filtered)
 * Pulls real data from /api/v2/care/*
 */

type ServiceType = 'clinic' | 'video' | 'home';

const SERVICE_CARDS: { key: ServiceType; icon: any; color: string }[] = [
  { key: 'clinic', icon: Stethoscope, color: '#10B981' },
  { key: 'video', icon: Video, color: '#8B5CF6' },
  { key: 'home', icon: HomeIcon, color: '#0EA5E9' },
];

const SORT_FILTERS = [
  { key: '', label_key: 'care.filters.all' },
  { key: 'available_today', label_key: 'care.filters.available_today' },
  { key: 'rating', label_key: 'care.filters.top_rated' },
  { key: 'experience', label_key: 'care.filters.experience' },
  { key: 'price_asc', label_key: 'care.filters.price_low' },
];

export default function Consultations() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();

  const [q, setQ] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType | null>(null);
  const [specialty, setSpecialty] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('');
  const [specialties, setSpecialties] = useState<{ specialty: string; count: number }[]>([]);
  const [doctors, setDoctors] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Initial load
  useEffect(() => {
    api.care.specialties().then(setSpecialties).catch(() => {});
  }, []);

  const loadDoctors = useCallback(async () => {
    setError(null);
    try {
      const params: any = { limit: 30 };
      if (serviceType) params.service_type = serviceType;
      if (specialty) params.specialty = specialty;
      if (q.trim()) params.q = q.trim();
      if (activeFilter === 'available_today') params.available_today = true;
      else if (activeFilter && activeFilter !== '') params.sort = activeFilter;
      const r: any = await api.care.doctors(params);
      setDoctors(r.items || []);
    } catch (e: any) {
      setError(e?.message || t('common.error'));
      setDoctors([]);
    }
  }, [serviceType, specialty, activeFilter, q]);

  useEffect(() => { loadDoctors(); }, [loadDoctors]);

  const onRefresh = async () => {
    setRefreshing(true);
    try { await loadDoctors(); }
    finally { setRefreshing(false); }
  };

  const greetingName = user?.full_name?.split(' ')[0] || '';

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={[styles.header, { paddingHorizontal: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('home.hello')}{greetingName ? `، ${greetingName}` : ''} 👋</Text>
            <Text style={styles.title}>{t('care.greeting')}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/care/appointments' as any)} style={styles.iconBtn}>
            <Calendar color={Theme.primary} size={20} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={{ paddingHorizontal: 18, marginTop: 10 }}>
          <GlassCard style={styles.searchWrap}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <TextInput
              style={[styles.searchInput, { textAlign: isRTL() ? 'right' : 'left' }]}
              placeholder={t('care.search_placeholder')}
              placeholderTextColor={Theme.textMuted}
              value={q}
              onChangeText={setQ}
              returnKeyType="search"
            />
          </GlassCard>
        </View>

        {/* 3 service-type cards */}
        <View style={[styles.serviceRow, { paddingHorizontal: 18 }]}>
          {SERVICE_CARDS.map((s) => {
            const Icon = s.icon;
            const active = serviceType === s.key;
            return (
              <TouchableOpacity
                key={s.key}
                onPress={() => setServiceType(active ? null : s.key)}
                activeOpacity={0.85}
                style={{ flex: 1 }}
              >
                <GlassCard style={[styles.serviceCard, active && { borderColor: s.color, borderWidth: 2 }]}>
                  <View style={[styles.serviceIcon, { backgroundColor: s.color + '15' }]}>
                    <Icon color={s.color} size={22} />
                  </View>
                  <Text style={styles.serviceTitle} numberOfLines={1}>{t(`care.service.${s.key}`)}</Text>
                  <Text style={styles.serviceDesc} numberOfLines={2}>{t(`care.service.${s.key}_desc`)}</Text>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Quick filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 8, paddingVertical: 4 }}>
          {SORT_FILTERS.map((f) => {
            const active = activeFilter === f.key;
            return (
              <TouchableOpacity key={f.label_key} onPress={() => setActiveFilter(f.key)} activeOpacity={0.85}
                style={[styles.pill, active && styles.pillActive]}>
                {active && <CheckCircle2 color={Theme.primary} size={12} />}
                <Text style={[styles.pillText, active && { color: Theme.primary }]}>{t(f.label_key)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Specialties strip */}
        {specialties.length > 0 && (
          <View style={{ marginTop: 6 }}>
            <Text style={[styles.section, { paddingHorizontal: 18 }]}>{t('care.specialties')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 8, paddingVertical: 4 }}>
              <TouchableOpacity onPress={() => setSpecialty(null)} activeOpacity={0.85}
                style={[styles.specChip, !specialty && styles.specChipActive]}>
                <Text style={[styles.specText, !specialty && { color: '#fff' }]}>{t('care.specialty.all')}</Text>
              </TouchableOpacity>
              {specialties.map((s) => {
                const active = specialty === s.specialty;
                return (
                  <TouchableOpacity key={s.specialty} onPress={() => setSpecialty(active ? null : s.specialty)} activeOpacity={0.85}
                    style={[styles.specChip, active && styles.specChipActive]}>
                    <Text style={[styles.specText, active && { color: '#fff' }]}>{s.specialty}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Doctor list */}
        <Text style={[styles.section, { paddingHorizontal: 18, marginTop: 8 }]}>{t('care.doctors')}</Text>
        <View style={{ paddingHorizontal: 18, gap: 12 }}>
          {doctors === null ? (
            <View style={{ paddingVertical: 30 }}><ActivityIndicator color={Theme.primary} size="large" /></View>
          ) : error ? (
            <GlassCard style={{ padding: 16 }}><ErrorState message={error} onRetry={loadDoctors} /></GlassCard>
          ) : doctors.length === 0 ? (
            <GlassCard style={{ padding: 16 }}>
              <EmptyState icon="🩺" title={t('care.no_doctors')} subtitle={t('care.no_doctors_sub')} />
            </GlassCard>
          ) : (
            doctors.map((d) => <DoctorCard key={d.id} doctor={d} onPress={() => router.push(`/care/doctor/${d.id}` as any)} onBook={() => router.push(`/care/booking/${d.id}` as any)} />)
          )}
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function DoctorCard({ doctor, onPress, onBook }: any) {
  const modes: string[] = doctor.consultation_modes || [];
  const minPrice = Math.min(...['price_clinic', 'price_online', 'price_home'].map((k) => doctor[k]).filter((p) => typeof p === 'number'));
  const nextLabel = formatNextSlot(doctor.next_available_at);
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
      <GlassCard style={styles.docCard}>
        <View style={styles.docTopRow}>
          {/* Avatar */}
          <View style={styles.docAvatar}>
            <Text style={{ fontSize: 28 }}>{doctor.specialty?.includes('أطفال') ? '👶' : doctor.specialty?.includes('قلب') ? '❤️' : doctor.specialty?.includes('أسنان') ? '🦷' : '👨‍⚕️'}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.docName} numberOfLines={1}>{doctor.name_ar}</Text>
            <Text style={styles.docSpec} numberOfLines={1}>{doctor.specialty}{doctor.years_experience ? ` • ${t('care.experience_years', { n: doctor.years_experience })}` : ''}</Text>
            <View style={styles.docMetaRow}>
              <Star color="#F59E0B" size={12} fill="#F59E0B" />
              <Text style={styles.docMetaText}>{(doctor.rating ?? 0).toFixed(1)}</Text>
              {!!doctor.hospital && <><Text style={styles.docMetaDot}>•</Text><MapPin color={Theme.textMuted} size={11} /><Text style={styles.docMetaText} numberOfLines={1}>{doctor.hospital}</Text></>}
            </View>
          </View>
        </View>

        {/* Mode badges */}
        <View style={styles.modeRow}>
          {modes.includes('clinic') && <ModeBadge label={t('care.modes.clinic')} color="#10B981" />}
          {modes.includes('video') && <ModeBadge label={t('care.modes.video')} color="#8B5CF6" />}
          {modes.includes('home') && <ModeBadge label={t('care.modes.home')} color="#0EA5E9" />}
        </View>

        {/* Footer: next slot + price + CTA */}
        <View style={styles.docFooter}>
          <View style={{ flex: 1 }}>
            <Text style={styles.priceLabel}>{t('care.from_price', { p: `${isFinite(minPrice) ? minPrice : '—'} ${t('common.currency')}` })}</Text>
            <View style={styles.nextRow}>
              <Clock color={Theme.accent} size={11} />
              <Text style={styles.nextLabel} numberOfLines={1}>{nextLabel}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onBook} activeOpacity={0.85} style={styles.bookBtn}>
            <Text style={styles.bookBtnText}>{t('care.book_now')}</Text>
          </TouchableOpacity>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

function ModeBadge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '15' }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

function formatNextSlot(iso?: string | null): string {
  if (!iso) return t('care.next_unavailable');
  try {
    const d = new Date(iso);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const t2 = new Date(today.getTime() + 24 * 3600_000);
    const dDay = new Date(d); dDay.setHours(0, 0, 0, 0);
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    let prefix: string;
    if (dDay.getTime() === today.getTime()) prefix = 'اليوم';
    else if (dDay.getTime() === t2.getTime()) prefix = 'غداً';
    else prefix = d.toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short' });
    return t('care.next_available', { t: `${prefix} ${hh}:${mm}` });
  } catch { return t('care.next_unavailable'); }
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greet: { color: Theme.textMuted, fontSize: 13 },
  title: { color: Theme.text, fontWeight: '900', fontSize: 19, marginTop: 4 },
  iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, color: Theme.text, fontSize: 14, padding: 0, ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'none' } as any : {}) },
  serviceRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  serviceCard: { padding: 12, alignItems: 'center', minHeight: 110, justifyContent: 'center' },
  serviceIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  serviceTitle: { color: Theme.text, fontWeight: '900', fontSize: 12, textAlign: 'center' },
  serviceDesc: { color: Theme.textMuted, fontSize: 10, textAlign: 'center', marginTop: 3, lineHeight: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  pillActive: { backgroundColor: Theme.primarySoft, borderColor: Theme.primary },
  pillText: { color: Theme.text, fontSize: 12, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '800', fontSize: 14, marginTop: 14, marginBottom: 8 },
  specChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  specChipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  specText: { color: Theme.text, fontSize: 12, fontWeight: '700' },
  docCard: { padding: 14, gap: 12 },
  docTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docAvatar: { width: 60, height: 60, borderRadius: 18, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  docName: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  docSpec: { color: Theme.textMuted, fontSize: 12 },
  docMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  docMetaText: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  docMetaDot: { color: Theme.textMuted, fontSize: 11 },
  modeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  docFooter: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  priceLabel: { color: Theme.primary, fontWeight: '900', fontSize: 13 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  nextLabel: { color: Theme.accent, fontSize: 10, fontWeight: '700' },
  bookBtn: { backgroundColor: Theme.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  bookBtnText: { color: '#fff', fontWeight: '900', fontSize: 12 },
});
