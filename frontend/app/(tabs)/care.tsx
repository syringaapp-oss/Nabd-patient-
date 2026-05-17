import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stethoscope, Video, Building2, Home as HomeIcon, Calendar, Bell } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState } from '@/src/components/States';
import { HealthFAB } from '@/src/components/HealthFAB';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

/** Care module — doctors, consultations, hospitals, home care, appointments. */
const CARE_SERVICES = [
  { key: 'doctor', icon: Stethoscope, color: '#10B981' },
  { key: 'video', icon: Video, color: '#8B5CF6' },
  { key: 'hospital', icon: Building2, color: '#06B6D4' },
  { key: 'home_care', icon: HomeIcon, color: '#84CC16' },
];

export default function Care() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}>
        <Text style={styles.title}>{t('care.title')}</Text>
        <Text style={styles.sub}>{t('care.subtitle')}</Text>

        {/* Services grid */}
        <View style={{ marginTop: 18, gap: 12 }}>
          {CARE_SERVICES.map((s) => {
            const Icon = s.icon;
            return (
              <TouchableOpacity key={s.key} onPress={() => router.push(`/coming-soon?svc=${s.key}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 16, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
                  <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: s.color + '15', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon color={s.color} size={26} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15 }}>{t(`svc.${s.key}.name`)}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 4 }}>{t(`svc.${s.key}.desc`)}</Text>
                  </View>
                  <View style={[styles.soonPill, { backgroundColor: 'rgba(245,158,11,0.12)' }]}>
                    <Bell color="#D97706" size={11} />
                    <Text style={styles.soonText}>{t('svc.coming_soon')}</Text>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Upcoming appointments placeholder */}
        <Text style={[styles.title, { fontSize: 17, marginTop: 28 }]}>{t('care.upcoming_appointments')}</Text>
        <GlassCard style={{ padding: 24, marginTop: 12 }}>
          <EmptyState icon="📅" title={t('care.no_appointments')} subtitle={t('care.subtitle')} />
        </GlassCard>
      </ScrollView>
      <HealthFAB />
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  sub: { color: Theme.textMuted, fontSize: 13, marginTop: 4 },
  soonPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  soonText: { color: '#D97706', fontSize: 10, fontWeight: '800' },
});
