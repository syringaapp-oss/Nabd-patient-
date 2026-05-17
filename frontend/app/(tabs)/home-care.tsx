import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart, Stethoscope, Baby, UserCheck, Clock, Calendar } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

/**
 * Home Care — MVP foundation. Backend bookings will be added next iteration.
 * Renders service catalog with realistic pricing and CTA "احجز الآن" that
 * navigates to a placeholder booking flow (to be extended later).
 */
const SERVICES = [
  { id: 'nursing-hour', name_key: 'home_care.svc.nursing', icon: 'nurse', price: 60, duration: 'hour', desc_ar: 'تمريض حقن وعلاج وجروح بالساعة', tags: ['حقن', 'جروح', 'قسطرة'] },
  { id: 'nursing-day', name_key: 'home_care.svc.nursing', icon: 'nurse', price: 320, duration: 'day', desc_ar: 'تمريض منزلي 8 ساعات يومياً', tags: ['مناوبة 8س'] },
  { id: 'nursing-month', name_key: 'home_care.svc.nursing', icon: 'nurse', price: 8500, duration: 'month', desc_ar: 'تمريض دوام كامل - شهر كامل', tags: ['روتيني'] },
  { id: 'physio-hour', name_key: 'home_care.svc.physio', icon: 'physio', price: 80, duration: 'hour', desc_ar: 'جلسات علاج طبيعي بأحدث الأجهزة', tags: ['تأهيل', 'تدليك'] },
  { id: 'elderly-day', name_key: 'home_care.svc.elderly', icon: 'elderly', price: 280, duration: 'day', desc_ar: 'رعاية كبار السن بتدريب متخصص', tags: ['دواء', 'تغذية'] },
  { id: 'elderly-month', name_key: 'home_care.svc.elderly', icon: 'elderly', price: 7200, duration: 'month', desc_ar: 'مرافق دائم - شهر كامل', tags: ['مرافق'] },
  { id: 'baby-hour', name_key: 'home_care.svc.baby', icon: 'baby', price: 70, duration: 'hour', desc_ar: 'عناية الرضيع تحت إشراف ممرضة', tags: ['حديثي الولادة'] },
];

const ICON_MAP: Record<string, React.ReactNode> = {
  nurse: <Stethoscope color={Theme.primary} size={26} />,
  physio: <Heart color={Theme.danger} size={26} />,
  elderly: <UserCheck color={Theme.accent} size={26} />,
  baby: <Baby color={'#F59E0B'} size={26} />,
};

export default function HomeCareTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'hour' | 'day' | 'month'>('all');
  const visible = SERVICES.filter((s) => filter === 'all' || s.duration === filter);

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }}>
        <Text style={styles.title}>{t('home_care.tab.title')}</Text>
        <Text style={styles.sub}>{t('home_care.tab.subtitle')}</Text>

        {/* Filter chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
          {[
            { k: 'all', label: 'الكل' },
            { k: 'hour', label: t('home_care.duration.hour') },
            { k: 'day', label: t('home_care.duration.day') },
            { k: 'month', label: t('home_care.duration.month') },
          ].map((f) => (
            <TouchableOpacity key={f.k} onPress={() => setFilter(f.k as any)} style={[styles.chip, filter === f.k && styles.chipActive]}>
              <Text style={[styles.chipTxt, filter === f.k && styles.chipTxtActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={{ gap: 12 }}>
          {visible.map((s) => (
            <GlassCard key={s.id} style={{ padding: 16 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.icBox}>{ICON_MAP[s.icon]}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.svcName}>{t(s.name_key)}</Text>
                  <Text style={styles.svcDesc} numberOfLines={2}>{s.desc_ar}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                    {s.tags.map((t2) => <View key={t2} style={styles.tag}><Text style={styles.tagTxt}>{t2}</Text></View>)}
                  </View>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
                <View>
                  <Text style={styles.price}>{s.price} {t('common.currency')}</Text>
                  <Text style={styles.priceUnit}>{t(`home_care.duration.${s.duration}`)}</Text>
                </View>
                <TouchableOpacity onPress={() => router.push(`/(tabs)?service_type=home_care&id=${s.id}` as any)} style={styles.bookBtn}>
                  <Calendar color="#fff" size={14} />
                  <Text style={styles.bookTxt}>{t('care.book_now')}</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          ))}
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
  chipTxtActive: { color: Theme.primary },
  icBox: { width: 60, height: 60, borderRadius: 18, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  svcName: { color: Theme.text, fontWeight: '900', fontSize: 15 },
  svcDesc: { color: Theme.textMuted, fontSize: 12, marginTop: 4, lineHeight: 18 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: Theme.primarySoft },
  tagTxt: { color: Theme.primary, fontSize: 10, fontWeight: '700' },
  price: { color: Theme.primary, fontWeight: '900', fontSize: 20 },
  priceUnit: { color: Theme.textMuted, fontSize: 11 },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12, backgroundColor: Theme.primary },
  bookTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});
