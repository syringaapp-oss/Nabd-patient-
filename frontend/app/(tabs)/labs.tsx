import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlaskConical, Scan, ArrowRight } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState } from '@/src/components/States';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

/** Labs & Imaging tab — MVP placeholder showing module boundaries, will be built in Phase 4. */
export default function LabsTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}>
        <Text style={styles.title}>{t('tab.labs')}</Text>
        <Text style={styles.sub}>{t('app.tagline')}</Text>

        <GlassCard style={{ padding: 18, marginTop: 18, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: '#F59E0B15', alignItems: 'center', justifyContent: 'center' }}>
            <FlaskConical color="#F59E0B" size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{t('svc.lab.name')}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{t('svc.lab.desc')}</Text>
          </View>
        </GlassCard>

        <GlassCard style={{ padding: 18, marginTop: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: '#EC489915', alignItems: 'center', justifyContent: 'center' }}>
            <Scan color="#EC4899" size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }}>{t('svc.radiology.name')}</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>{t('svc.radiology.desc')}</Text>
          </View>
        </GlassCard>

        <GlassCard style={{ padding: 24, marginTop: 24 }}>
          <EmptyState
            icon="🧪"
            title={t('svc.coming_soon')}
            subtitle="جاري إعداد هذه الوحدة. يمكنك حجز استشارة طبية في الوقت الحالي."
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
