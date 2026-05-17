import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function Emergency() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [symptoms, setSymptoms] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const onTrigger = async () => {
    setBusy(true);
    try {
      await api.emergency.trigger({ symptoms, severity: 'critical', location: { lat: 24.7136, lng: 46.6753, address: 'موقع افتراضي' } });
      setDone(true);
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message);
    } finally { setBusy(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('emergency.title')}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 60, paddingTop: 16 }}>
        {!done ? (
          <>
            <View style={styles.bigIconWrap}><Text style={{ fontSize: 80 }}>🚨</Text></View>
            <Text style={styles.heroTitle}>{t('emergency.title')}</Text>
            <Text style={styles.heroSub}>{t('emergency.subtitle')}</Text>
            <GlassCard style={{ padding: 18, marginTop: 20 }}>
              <Text style={styles.label}>{t('emergency.symptoms_label')}</Text>
              <TextInput
                style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
                value={symptoms}
                onChangeText={setSymptoms}
                multiline
                numberOfLines={4}
                placeholder="…"
                placeholderTextColor={Theme.textSubtle}
              />
            </GlassCard>
            <View style={{ marginTop: 22 }}>
              <PrimaryButton title={t('emergency.button')} variant="danger" onPress={onTrigger} loading={busy} />
            </View>
          </>
        ) : (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Text style={{ fontSize: 100 }}>✅</Text>
            <Text style={[styles.heroTitle, { color: Theme.success, marginTop: 18 }]}>{t('emergency.triggered')}</Text>
            <Text style={[styles.heroSub, { marginTop: 8 }]}>{t('emergency.triggered_subtitle')}</Text>
            <View style={{ marginTop: 30, width: '100%' }}>
              <PrimaryButton title={t('common.back')} onPress={() => router.back()} />
            </View>
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10, justifyContent: 'space-between' },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: Theme.text, fontWeight: '800', fontSize: 16 },
  bigIconWrap: { alignItems: 'center', marginTop: 20 },
  heroTitle: { color: Theme.text, fontWeight: '900', fontSize: 28, textAlign: 'center', marginTop: 14 },
  heroSub: { color: Theme.textMuted, fontSize: 14, textAlign: 'center', marginTop: 6 },
  label: { color: Theme.textMuted, fontSize: 12, marginBottom: 8 },
  input: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: Theme.r, paddingHorizontal: 14, paddingVertical: 12, color: Theme.text, fontSize: 14, minHeight: 80, textAlignVertical: 'top' },
});
