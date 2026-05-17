import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search as SearchIcon, X, Clock, Droplet, Home, Building2, Calendar, Sparkles } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const CAT_ICONS: Record<string, string> = { blood: '🩸', hormones: '⚗️', diabetes: '🍬', vitamins: '🌿', cardiac: '❤️', imaging: '📷', kidney: '🔬', liver: '🦠' };

export default function LabsTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [services, setServices] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [c, s, p, b] = await Promise.all([
        api.labs.categories().catch(() => []),
        api.labs.services(activeCat || undefined, q.trim() || undefined).catch(() => []),
        api.labs.packages().catch(() => []),
        api.labs.myBookings().catch(() => []),
      ]);
      setCategories(c || []); setServices(s || []); setPackages(p || []); setBookings(b || []);
    } finally { setRefreshing(false); }
  }, [activeCat, q]);

  useEffect(() => { load(); }, [load]);

  const popularSet = useMemo(() => [...services].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 8), [services]);

  return (
    <ScreenGradient>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        <Text style={styles.title}>{t('labs.tab.title')}</Text>
        <Text style={styles.sub}>{t('labs.tab.subtitle')}</Text>

        {/* SEARCH */}
        <GlassCard style={{ padding: 4, marginTop: 14 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 }}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <TextInput value={q} onChangeText={setQ} placeholder={t('pharmacy.search_hint')} placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} returnKeyType="search" />
            {!!q && <TouchableOpacity onPress={() => setQ('')} hitSlop={8}><X color={Theme.textMuted} size={16} /></TouchableOpacity>}
          </View>
        </GlassCard>

        {/* PACKAGES */}
        {packages.length > 0 && (
          <>
            <SectionHeader title={t('labs.section.packages')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              {packages.map((p) => (
                <TouchableOpacity key={p.id} onPress={() => router.push(`/labs/booking/${p.id}` as any)} style={styles.pkgCard} activeOpacity={0.85}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <Sparkles color="#fff" size={14} />
                    <Text style={styles.pkgBadge}>{t('labs.section.packages')}</Text>
                  </View>
                  <Text numberOfLines={2} style={styles.pkgName}>{p.name_ar}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 8 }}>
                    <Text style={styles.pkgPrice}>{p.price} {t('common.currency')}</Text>
                    {!!p.old_price && <Text style={styles.pkgOld}>{p.old_price}</Text>}
                  </View>
                  {p.fasting_required && (
                    <View style={[styles.pillTag, { backgroundColor: 'rgba(255,255,255,0.18)' }]}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{t('labs.fasting_hours', { n: p.fasting_hours || 8 })}</Text></View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* MY BOOKINGS */}
        {bookings.length > 0 && (
          <>
            <SectionHeader title={t('labs.section.my_bookings')} />
            <View style={{ gap: 8 }}>
              {bookings.slice(0, 3).map((b) => (
                <TouchableOpacity key={b.id} onPress={() => router.push(`/labs/booking/view/${b.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={styles.bookIcon}><Droplet color={Theme.primary} size={18} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{b.items?.[0]?.name_ar || ''} {(b.items?.length || 0) > 1 ? `+${b.items.length - 1}` : ''}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(b.scheduled_at).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })} • {b.state}</Text>
                      </View>
                      <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{b.total} {t('common.currency')}</Text>
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* CATEGORIES */}
        <SectionHeader title={t('labs.section.categories')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          <TouchableOpacity onPress={() => setActiveCat(null)} style={[styles.catCard, !activeCat && styles.catCardActive]}>
            <Text style={{ fontSize: 24 }}>✨</Text>
            <Text style={styles.catName} numberOfLines={1}>الكل</Text>
          </TouchableOpacity>
          {categories.map((c) => (
            <TouchableOpacity key={c.slug} onPress={() => setActiveCat(c.slug)} style={[styles.catCard, activeCat === c.slug && styles.catCardActive]}>
              <Text style={{ fontSize: 24 }}>{CAT_ICONS[c.slug] || '🩸'}</Text>
              <Text style={styles.catName} numberOfLines={1}>{t(`labs.cat.${c.slug}`)}</Text>
              <Text style={styles.catCount}>{c.count}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* POPULAR TESTS */}
        {!activeCat && popularSet.length > 0 && (
          <>
            <SectionHeader title={t('labs.section.popular')} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {popularSet.map((s) => <TestCard key={s.id} svc={s} onPress={() => router.push(`/labs/booking/${s.id}` as any)} />)}
            </View>
          </>
        )}

        {/* ALL TESTS */}
        <SectionHeader title={t('labs.section.all_tests')} />
        {services.length === 0 ? (
          <GlassCard style={{ padding: 18 }}><Text style={{ color: Theme.textMuted, fontSize: 13, textAlign: 'center' }}>{t('search.no_results')}</Text></GlassCard>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {services.map((s) => <TestCard key={s.id} svc={s} onPress={() => router.push(`/labs/booking/${s.id}` as any)} />)}
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function TestCard({ svc, onPress }: { svc: any; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={styles.testCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 26 }}>{CAT_ICONS[svc.category] || '🩸'}</Text>
        {svc.fasting_required && <View style={styles.fastingPill}><Text style={styles.fastingTxt}>{t('labs.fasting_required')}</Text></View>}
      </View>
      <Text numberOfLines={2} style={styles.testName}>{svc.name_ar}</Text>
      {!!svc.short_code && <Text style={styles.testCode}>{svc.short_code}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
        <Clock color={Theme.textMuted} size={11} />
        <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{t('labs.turnaround', { h: svc.turnaround_hours || 24 })}</Text>
      </View>
      <Text style={styles.testPrice}>{svc.price} {t('common.currency')}</Text>
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  input: { flex: 1, color: Theme.text, fontSize: 14, paddingVertical: 12, paddingHorizontal: 8 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 22, marginBottom: 10 },
  pkgCard: { width: 220, padding: 14, borderRadius: 18, backgroundColor: Theme.primary },
  pkgBadge: { color: '#fff', fontSize: 10, fontWeight: '800' },
  pkgName: { color: '#fff', fontSize: 14, fontWeight: '900', minHeight: 32 },
  pkgPrice: { color: '#fff', fontSize: 22, fontWeight: '900' },
  pkgOld: { color: 'rgba(255,255,255,0.7)', fontSize: 12, textDecorationLine: 'line-through' },
  pillTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 8 },
  catCard: { width: 88, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center' },
  catCardActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  catName: { color: Theme.text, fontWeight: '800', fontSize: 11, marginTop: 6, textAlign: 'center' },
  catCount: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  testCard: { width: '48%', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  testName: { color: Theme.text, fontSize: 12, fontWeight: '800', marginTop: 8, minHeight: 32 },
  testCode: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  testPrice: { color: Theme.primary, fontWeight: '900', fontSize: 14, marginTop: 8 },
  fastingPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.warningSoft },
  fastingTxt: { color: Theme.warning, fontSize: 9, fontWeight: '800' },
  bookIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
