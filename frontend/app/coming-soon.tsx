import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Bell } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';

const SVC_VISUALS: Record<string, { emoji: string; color: string }> = {
  doctor: { emoji: '👨‍⚕️', color: '#10B981' },
  video: { emoji: '📹', color: '#8B5CF6' },
  lab: { emoji: '🧪', color: '#F59E0B' },
  radiology: { emoji: '🩻', color: '#EC4899' },
  hospital: { emoji: '🏥', color: '#06B6D4' },
  home_care: { emoji: '🏡', color: '#84CC16' },
  ai: { emoji: '✨', color: '#A78BFA' },
  medication: { emoji: '⏰', color: '#0EA5E9' },
};

export default function ComingSoon() {
  const { svc } = useLocalSearchParams<{ svc: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const v = SVC_VISUALS[svc as string] || { emoji: '✨', color: Theme.primary };
  const name = t(`svc.${svc}.name`);
  const desc = t(`svc.${svc}.desc`);

  return (
    <ScreenGradient>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color={Theme.text} size={20} style={{ transform: [{ rotate: isRTL() ? '180deg' : '0deg' }] }} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40, alignItems: 'center', paddingTop: 12 }}>
        <View style={[styles.iconWrap, { backgroundColor: v.color + '12', borderColor: v.color + '40' }]}>
          <Text style={{ fontSize: 100 }}>{v.emoji}</Text>
        </View>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.desc}>{desc}</Text>
        <GlassCard style={{ padding: 22, marginTop: 28, alignItems: 'center', width: '100%' }}>
          <View style={[styles.soonBadge, { backgroundColor: v.color + '15' }]}>
            <Bell color={v.color} size={14} />
            <Text style={[styles.soonText, { color: v.color }]}>{t('svc.coming_soon')}</Text>
          </View>
          <Text style={styles.bodyText}>{t('coming_soon.body')}</Text>
        </GlassCard>
        <View style={{ marginTop: 30, width: '100%' }}>
          <PrimaryButton title={t('common.back')} variant="mute" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  iconWrap: { width: 200, height: 200, borderRadius: 50, alignItems: 'center', justifyContent: 'center', marginTop: 30, borderWidth: 1 },
  title: { color: Theme.text, fontWeight: '900', fontSize: 28, marginTop: 24, textAlign: 'center' },
  desc: { color: Theme.textMuted, fontSize: 14, marginTop: 8, textAlign: 'center' },
  soonBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, marginBottom: 12 },
  soonText: { fontSize: 12, fontWeight: '900' },
  bodyText: { color: Theme.text, fontSize: 13, textAlign: 'center', lineHeight: 22 },
});
