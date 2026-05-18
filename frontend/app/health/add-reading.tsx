import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Heart, Droplet, Activity, Weight, Thermometer, Wind } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const TYPES = [
  { k: 'bp', icon: 'heart', color: Theme.danger, unit: 'mmHg' },
  { k: 'glucose', icon: 'droplet', color: '#F59E0B', unit: 'mg/dL' },
  { k: 'heart_rate', icon: 'activity', color: Theme.primary, unit: 'bpm' },
  { k: 'weight', icon: 'weight', color: Theme.accent, unit: 'kg' },
  { k: 'temperature', icon: 'thermometer', color: '#EF4444', unit: '°C' },
  { k: 'spo2', icon: 'wind', color: '#06B6D4', unit: '%' },
];

const CONTEXTS = ['before_meal', 'after_meal', 'morning', 'bedtime'];

const getIcon = (k: string, color: string) => {
  const size = 22;
  switch (k) {
    case 'heart': return <Heart color={color} size={size} />;
    case 'droplet': return <Droplet color={color} size={size} />;
    case 'activity': return <Activity color={color} size={size} />;
    case 'weight': return <Weight color={color} size={size} />;
    case 'thermometer': return <Thermometer color={color} size={size} />;
    case 'wind': return <Wind color={color} size={size} />;
    default: return null;
  }
};

export default function AddReading() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<string>(params.type || 'bp');
  const [value, setValue] = useState('');
  const [secondary, setSecondary] = useState('');
  const [ctx, setCtx] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const cur = TYPES.find((x) => x.k === type)!;

  const save = async () => {
    const v = value.trim();
    if (!v) { Alert.alert('أدخل القيمة'); return; }
    let finalValue = v;
    let valSec: number | undefined;
    if (type === 'bp') {
      if (!secondary.trim()) { Alert.alert(t('health.add.diastolic')); return; }
      finalValue = `${v}/${secondary}`;
      valSec = parseFloat(secondary);
    }
    setSaving(true);
    try {
      await api.health.addVital({ type, value: finalValue, value_secondary: valSec, unit: cur.unit, context: ctx || undefined, notes: notes || undefined });
      Alert.alert(t('health.add.saved'));
      router.back();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || '');
    } finally { setSaving(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>{t('health.add.title')}</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 100 }} keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
            {TYPES.map((tt) => (
              <TouchableOpacity key={tt.k} onPress={() => { setType(tt.k); setValue(''); setSecondary(''); }} style={[styles.typeCard, type === tt.k && { borderColor: tt.color, backgroundColor: '#fff' }]}>
                {getIcon(tt.icon, type === tt.k ? tt.color : Theme.textMuted)}
                <Text style={[styles.typeLabel, type === tt.k && { color: tt.color }]}>{t(`health.vitals.${tt.k}.label`)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <GlassCard style={{ padding: 18, marginTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              {getIcon(cur.icon, cur.color)}
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>{t(`health.vitals.${type}.label`)}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 12, marginLeft: 'auto' }}>{cur.unit}</Text>
            </View>
            {type === 'bp' ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lbl}>{t('health.add.systolic')}</Text>
                  <TextInput value={value} onChangeText={setValue} keyboardType="numeric" placeholder="120" placeholderTextColor={Theme.textSubtle} style={styles.bigInput} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lbl}>{t('health.add.diastolic')}</Text>
                  <TextInput value={secondary} onChangeText={setSecondary} keyboardType="numeric" placeholder="80" placeholderTextColor={Theme.textSubtle} style={styles.bigInput} />
                </View>
              </View>
            ) : (
              <TextInput value={value} onChangeText={setValue} keyboardType="numeric" placeholder="0" placeholderTextColor={Theme.textSubtle} style={styles.bigInput} />
            )}
          </GlassCard>

          {(type === 'glucose' || type === 'bp') && (
            <>
              <Text style={styles.section}>{t('health.add.context.label')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {CONTEXTS.map((c) => (
                  <TouchableOpacity key={c} onPress={() => setCtx(ctx === c ? '' : c)} style={[styles.chip, ctx === c && styles.chipActive]}>
                    <Text style={[styles.chipTxt, ctx === c && { color: Theme.primary }]}>{t(`health.add.context.${c}`)}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={styles.section}>{t('health.add.notes')}</Text>
          <GlassCard style={{ padding: 12 }}>
            <TextInput value={notes} onChangeText={setNotes} multiline placeholder="..." placeholderTextColor={Theme.textSubtle} style={[styles.fieldInput, { minHeight: 60, textAlign: isRTL() ? 'right' : 'left' }]} />
          </GlassCard>
        </ScrollView>
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <PrimaryButton title={saving ? '...' : t('health.add.save')} onPress={save} disabled={saving} />
        </View>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  typeCard: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: Theme.bgSoft, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', minWidth: 88 },
  typeLabel: { color: Theme.textMuted, fontWeight: '800', fontSize: 11, marginTop: 6 },
  bigInput: { color: Theme.text, fontSize: 28, fontWeight: '900', padding: 14, backgroundColor: Theme.bgSoft, borderRadius: 12, textAlign: 'center' },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 18, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
  fieldInput: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
