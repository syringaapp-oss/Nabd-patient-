import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pill, Hospital, Stethoscope, FlaskConical, Scan, HomeIcon, Syringe, Activity, Ambulance, Package, Apple, Brain, Video, User, ChevronLeft, X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { PROVIDER_TYPES } from '@/src/api/provider';
import { useProvider } from '@/src/contexts/ProviderContext';

const ICONS: Record<string, any> = { pill: Pill, hospital: Hospital, stethoscope: Stethoscope, 'user-md': User, flask: FlaskConical, scan: Scan, 'home-heart': HomeIcon, syringe: Syringe, activity: Activity, ambulance: Ambulance, package: Package, apple: Apple, brain: Brain, video: Video };

export default function SelectType() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setPending } = useProvider();
  const [chosen, setChosen] = useState<string | null>(null);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.canGoBack() && router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تسجيل مقدم خدمة</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 120 }}>
        <Text style={styles.h1}>اختر نوع الخدمة الطبية</Text>
        <Text style={styles.sub}>ستتغير متطلبات التسجيل حسب النوع الذي تختاره</Text>
        <View style={styles.grid}>
          {PROVIDER_TYPES.map((t) => {
            const Ic = ICONS[t.icon] || Stethoscope;
            const active = chosen === t.key;
            return (
              <TouchableOpacity key={t.key} activeOpacity={0.85} onPress={() => setChosen(t.key)} style={{ width: '48%', marginBottom: 10 }}>
                <GlassCard style={[styles.card, active && styles.cardActive]}>
                  <View style={[styles.icBox, active && { backgroundColor: Theme.primary }]}>
                    <Ic color={active ? '#fff' : Theme.primary} size={24} />
                  </View>
                  <Text style={[styles.cardTitle, active && { color: Theme.primary }]} numberOfLines={1}>{t.name_ar}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>{t.desc_ar}</Text>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <PrimaryButton title="متابعة" disabled={!chosen} onPress={() => { if (chosen) { setPending({ provider_type: chosen }); router.push('/(provider)/portal/register' as any); } }} />
        <TouchableOpacity onPress={() => router.push('/(provider)/portal/login' as any)} style={{ alignItems: 'center', marginTop: 10 }}><Text style={styles.link}>لدي حساب بالفعل — تسجيل الدخول</Text></TouchableOpacity>
      </View>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  h1: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 6, textAlign: 'center' },
  sub: { color: Theme.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { padding: 14, alignItems: 'flex-start', minHeight: 130, borderWidth: 1.5, borderColor: 'transparent' },
  cardActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  icBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  cardTitle: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  cardDesc: { color: Theme.textMuted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  link: { color: Theme.primary, fontWeight: '700', fontSize: 12 },
});
