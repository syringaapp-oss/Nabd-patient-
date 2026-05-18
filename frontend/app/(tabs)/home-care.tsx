import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart, Stethoscope, Baby, UserCheck, Calendar, Search as SearchIcon, X, Star, Clock, HelpCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import CustomServiceRequestModal from '@/src/components/CustomServiceRequestModal';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const CAT_ICONS: Record<string, React.ReactNode> = {
  nursing: <Stethoscope color={Theme.primary} size={22} />,
  physio: <Heart color={Theme.danger} size={22} />,
  elderly: <UserCheck color={Theme.accent} size={22} />,
  baby: <Baby color={'#F59E0B'} size={22} />,
  iv: <Stethoscope color={'#06B6D4'} size={22} />,
  wound: <Heart color={'#EF4444'} size={22} />,
  post_op: <UserCheck color={'#8B5CF6'} size={22} />,
  followup: <Calendar color={Theme.primary} size={22} />,
};

export default function HomeCareTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [duration, setDuration] = useState<string>('all');
  const [services, setServices] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCustomRequest, setShowCustomRequest] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c, b] = await Promise.all([
        api.homeCare.services(cat !== 'all' ? cat : undefined, q.trim() || undefined, duration !== 'all' ? duration : undefined).catch(() => []),
        api.homeCare.categories().catch(() => []),
        api.homeCare.myBookings().catch(() => []),
      ]);
      setServices(s || []); setCategories(c || []); setBookings(b || []);
    } finally { setLoading(false); setRefreshing(false); }
  }, [cat, duration, q]);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}>
        <Text style={styles.title}>{t('home_care.tab.title')}</Text>
        <Text style={styles.sub}>{t('home_care.tab.subtitle')}</Text>

        <GlassCard style={{ padding: 4, marginTop: 14 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 }}>
            <SearchIcon color={Theme.textMuted} size={18} />
            <TextInput value={q} onChangeText={setQ} placeholder="ابحث باسم الخدمة المنزلية" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} returnKeyType="search" />
            {!!q && <TouchableOpacity onPress={() => setQ('')} hitSlop={8}><X color={Theme.textMuted} size={16} /></TouchableOpacity>}
          </View>
        </GlassCard>

        {bookings.length > 0 && (
          <TouchableOpacity onPress={() => router.push('/home-care/bookings' as any)} activeOpacity={0.85}>
            <GlassCard style={{ padding: 14, marginTop: 14 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.bookIcon}><Calendar color={Theme.primary} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{t('home_care.bookings.title')}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{bookings.length} حجز</Text>
                </View>
                <Text style={{ color: Theme.primary, fontWeight: '900' }}>{isRTL() ? '‹' : '›'}</Text>
              </View>
            </GlassCard>
          </TouchableOpacity>
        )}

        <Text style={styles.section}>{t('labs.section.categories')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          <TouchableOpacity onPress={() => setCat('all')} style={[styles.catCard, cat === 'all' && styles.catCardActive]}>
            <Text style={{ fontSize: 22 }}>✨</Text>
            <Text style={styles.catName}>الكل</Text>
          </TouchableOpacity>
          {categories.map((c) => (
            <TouchableOpacity key={c.slug} onPress={() => setCat(c.slug)} style={[styles.catCard, cat === c.slug && styles.catCardActive]}>
              {CAT_ICONS[c.slug] || <Stethoscope color={Theme.primary} size={22} />}
              <Text style={styles.catName} numberOfLines={1}>{t(`home_care.cat.${c.slug}`)}</Text>
              <Text style={styles.catCount}>{c.count}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 10 }}>
          {[{ k: 'all', label: 'الكل' }, { k: 'hour', label: t('home_care.duration.hour') }, { k: 'day', label: t('home_care.duration.day') }, { k: 'month', label: t('home_care.duration.month') }, { k: 'session', label: 'جلسة' }, { k: 'visit', label: 'زيارة' }].map((f) => (
            <TouchableOpacity key={f.k} onPress={() => setDuration(f.k)} style={[styles.chip, duration === f.k && styles.chipActive]}>
              <Text style={[styles.chipTxt, duration === f.k && { color: Theme.primary }]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.section}>الخدمات المتاحة</Text>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 20 }} /> : services.length === 0 ? (
          <GlassCard style={{ padding: 18 }}><Text style={{ color: Theme.textMuted, textAlign: 'center' }}>{t('search.no_results')}</Text></GlassCard>
        ) : (
          <View style={{ gap: 10 }}>
            {services.map((s) => (
              <GlassCard key={s.id} style={{ padding: 14 }}>
                <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                  <View style={styles.icBox}>{CAT_ICONS[s.category] || <Stethoscope color={Theme.primary} size={22} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.svcName} numberOfLines={1}>{s.name_ar}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <Star color={'#F59E0B'} size={11} fill={'#F59E0B'} />
                      <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{s.rating} • {t(`home_care.cat.${s.category}`)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {(s.tags || []).slice(0, 2).map((tg: string) => <View key={tg} style={styles.tag}><Text style={styles.tagTxt}>{tg}</Text></View>)}
                    </View>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                  <View>
                    <Text style={styles.price}>{s.price} {t('common.currency')}</Text>
                    <Text style={styles.priceUnit}>/ {t(`home_care.duration.${s.duration}`) || s.duration}</Text>
                  </View>
                  <TouchableOpacity onPress={() => router.push(`/home-care/booking/${s.id}` as any)} style={styles.bookBtn}>
                    <Calendar color="#fff" size={14} />
                    <Text style={styles.bookTxt}>{t('care.book_now')}</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            ))}
          </View>
        )}

        {/* CUSTOM SERVICE REQUEST CTA */}
        <TouchableOpacity onPress={() => setShowCustomRequest(true)} activeOpacity={0.85}>
          <GlassCard style={styles.customCta}>
            <View style={styles.customCtaIcon}><HelpCircle color={Theme.primary} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>لم تجد الخدمة المطلوبة؟</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>اطلبها مباشرة بكتابة الاسم أو إرفاق صورة الوصفة</Text>
            </View>
            <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 13 }}>{isRTL() ? '‹' : '›'}</Text>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>

      <CustomServiceRequestModal visible={showCustomRequest} onClose={() => setShowCustomRequest(false)} kind="HOME_CARE" />
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  input: { flex: 1, color: Theme.text, fontSize: 14, paddingVertical: 12, paddingHorizontal: 8 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 22, marginBottom: 10 },
  catCard: { width: 88, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft, alignItems: 'center' },
  catCardActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  catName: { color: Theme.text, fontWeight: '800', fontSize: 11, marginTop: 6, textAlign: 'center' },
  catCount: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  icBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: Theme.primarySoft },
  tagTxt: { color: Theme.primary, fontSize: 10, fontWeight: '700' },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 18 },
  priceUnit: { color: Theme.textMuted, fontSize: 11 },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.primary },
  bookTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
  bookIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  customCta: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, marginTop: 16, borderWidth: 1.5, borderColor: Theme.primary, borderStyle: 'dashed' },
  customCtaIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
