import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Heart, Syringe } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

/** Home Care tab — Phase 5 placeholder with module boundaries. */
export default function HomeCareTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const SERVICES = [
    { icon: Syringe, color: '#10B981', label: 'تمريض منزلي', desc: 'حقن وريدية، رعاية جروح' },
    { icon: Activity, color: '#8B5CF6', label: 'علاج طبيعي', desc: 'جلسات منزلية متخصصة' },
    { icon: Heart, color: '#EC4899', label: 'رعاية كبار السن', desc: 'متابعة يومية وأسبوعية' },
  ];
  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}>
        <Text style={styles.title}>{t('tab.home_care')}</Text>
        <Text style={styles.sub}>{t('app.tagline')}</Text>

        <View style={{ marginTop: 18, gap: 12 }}>
          {SERVICES.map((s) => {
            const Icon = s.icon;
            return (
              <GlassCard key={s.label} style={{ padding: 16, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: s.color + '15', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon color={s.color} size={26} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{s.label}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{s.desc}</Text>
                </View>
              </GlassCard>
            );
          })}
        </View>

        <GlassCard style={{ padding: 24, marginTop: 24 }}>
          <EmptyState
            icon="🏠"
            title={t('svc.coming_soon')}
            subtitle="خدمات الرعاية المنزلية ستتوفر قريباً. ابدأ بحجز استشارة فيديو أو زيارة منزلية لطبيب."
            action={{ label: t('care.book_now'), onPress: () => router.push('/(tabs)' as any) }}
          />
        </GlassCard>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  sub: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
});
