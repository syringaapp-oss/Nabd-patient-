import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Pill, Clock as ClockIcon, Plus, Trash2, Calendar, Infinity as InfinityIcon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

type Duration = 'days' | 'permanent' | 'chronic';

const DOSE_PRESETS = ['1 حبة', '2 حبة', '1 كبسولة', '1 ملعقة', '5 مل', '10 مل', 'حقنة واحدة'];
const FREQ_PRESETS = [
  { label: 'مرة يومياً', times: ['08:00'] },
  { label: 'مرتين يومياً', times: ['08:00', '20:00'] },
  { label: '3 مرات يومياً', times: ['08:00', '14:00', '20:00'] },
  { label: '4 مرات يومياً', times: ['06:00', '12:00', '18:00', '00:00'] },
  { label: 'كل 8 ساعات', times: ['06:00', '14:00', '22:00'] },
  { label: 'كل 12 ساعة', times: ['08:00', '20:00'] },
];

export default function ReminderAddScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [dose, setDose] = useState('1 حبة');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [duration, setDuration] = useState<Duration>('days');
  const [durationDays, setDurationDays] = useState('7');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const applyFreqPreset = (preset: { times: string[] }) => setTimes(preset.times);
  const addTime = () => setTimes([...times, '12:00']);
  const removeTime = (i: number) => setTimes(times.filter((_, idx) => idx !== i));
  const updTime = (i: number, v: string) => setTimes(times.map((t2, idx) => (idx === i ? v : t2)));

  const save = async () => {
    if (!name.trim()) { Alert.alert('الرجاء إدخال اسم الدواء'); return; }
    if (!times.length) { Alert.alert('الرجاء إدخال موعد واحد على الأقل'); return; }
    setSaving(true);
    try {
      const payload: any = {
        medicine_name_ar: name.trim(),
        dose: dose.trim() || '1',
        times: times.map((t) => t.trim()),
        notes: notes.trim() || undefined,
      };
      if (duration === 'days') {
        const d = parseInt(durationDays, 10);
        if (!d || d < 1) { Alert.alert('الرجاء إدخال عدد أيام صحيح'); setSaving(false); return; }
        payload.duration_days = d;
      } else if (duration === 'permanent') {
        payload.permanent = true;
      } else if (duration === 'chronic') {
        payload.chronic = true;
      }
      await api.health.createReminder(payload);
      router.back();
    } catch (e: any) {
      Alert.alert('فشل الحفظ', e?.message || '');
    } finally { setSaving(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>تذكير جديد</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
          {/* === SECTION: Medicine === */}
          <SectionTitle>الدواء</SectionTitle>
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <View style={styles.icSm}><Pill color={Theme.primary} size={18} /></View>
              <Text style={styles.lbl}>اسم الدواء *</Text>
            </View>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="مثال: بنادول، كاتافلاست، ميتفورمين"
              placeholderTextColor={Theme.textSubtle}
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
            />

            <View style={{ marginTop: 14 }}>
              <Text style={styles.lbl}>الجرعة</Text>
              <TextInput
                value={dose}
                onChangeText={setDose}
                placeholder="1 حبة / 5 مل / حقنة"
                placeholderTextColor={Theme.textSubtle}
                style={[styles.input, { textAlign: isRTL() ? 'right' : 'left', marginTop: 6 }]}
              />
              <View style={styles.chipRow}>
                {DOSE_PRESETS.map((d) => (
                  <Pressable key={d} onPress={() => setDose(d)} style={[styles.chip, dose === d && styles.chipActive]}>
                    <Text style={[styles.chipTxt, dose === d && { color: '#fff' }]}>{d}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </GlassCard>

          {/* === SECTION: Frequency presets === */}
          <SectionTitle>التكرار</SectionTitle>
          <GlassCard style={{ padding: 12 }}>
            <View style={styles.chipRow}>
              {FREQ_PRESETS.map((p) => {
                const active = JSON.stringify(p.times) === JSON.stringify(times);
                return (
                  <Pressable key={p.label} onPress={() => applyFreqPreset(p)} style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipTxt, active && { color: '#fff' }]}>{p.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </GlassCard>

          {/* === SECTION: Times === */}
          <View style={styles.sectionHead}>
            <Text style={styles.section}>المواعيد المحددة ({times.length})</Text>
            <TouchableOpacity onPress={addTime} style={styles.addBtn}><Plus color={Theme.primary} size={14} /><Text style={{ color: Theme.primary, fontSize: 12, fontWeight: '800', marginHorizontal: 4 }}>إضافة</Text></TouchableOpacity>
          </View>
          <GlassCard style={{ padding: 8 }}>
            {times.map((tm, i) => (
              <View key={i} style={styles.timeRow}>
                <View style={styles.icSm}><ClockIcon color={Theme.primary} size={16} /></View>
                <TextInput value={tm} onChangeText={(v) => updTime(i, v)} placeholder="HH:MM" placeholderTextColor={Theme.textSubtle} style={[styles.timeInput, { textAlign: isRTL() ? 'right' : 'left' }]} />
                {times.length > 1 && (
                  <TouchableOpacity onPress={() => removeTime(i)} style={styles.icBtn}><Trash2 color={Theme.error} size={16} /></TouchableOpacity>
                )}
              </View>
            ))}
          </GlassCard>

          {/* === SECTION: Duration === */}
          <SectionTitle>مدة العلاج</SectionTitle>
          <GlassCard style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <DurationOpt active={duration === 'days'} onPress={() => setDuration('days')} icon={<Calendar size={16} color={duration === 'days' ? '#fff' : Theme.textMuted} />} label="عدد أيام" />
              <DurationOpt active={duration === 'permanent'} onPress={() => setDuration('permanent')} icon={<InfinityIcon size={16} color={duration === 'permanent' ? '#fff' : Theme.textMuted} />} label="دائم" />
              <DurationOpt active={duration === 'chronic'} onPress={() => setDuration('chronic')} icon={<Pill size={16} color={duration === 'chronic' ? '#fff' : Theme.textMuted} />} label="مزمن" />
            </View>
            {duration === 'days' && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.lbl}>عدد الأيام</Text>
                <TextInput
                  value={durationDays}
                  onChangeText={(v) => setDurationDays(v.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="7"
                  placeholderTextColor={Theme.textSubtle}
                  style={[styles.input, { textAlign: isRTL() ? 'right' : 'left', marginTop: 6 }]}
                />
                <View style={styles.chipRow}>
                  {['3', '5', '7', '10', '14', '30'].map((d) => (
                    <Pressable key={d} onPress={() => setDurationDays(d)} style={[styles.chip, durationDays === d && styles.chipActive]}>
                      <Text style={[styles.chipTxt, durationDays === d && { color: '#fff' }]}>{d} يوم</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {duration === 'permanent' && (
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 10, lineHeight: 17 }}>سيستمر التذكير بشكل دائم حتى الإيقاف اليدوي.</Text>
            )}
            {duration === 'chronic' && (
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 10, lineHeight: 17 }}>أدوية الأمراض المزمنة — يتم تتبّع الالتزام والتنبيه عند انخفاضه.</Text>
            )}
          </GlassCard>

          {/* === SECTION: Notes === */}
          <SectionTitle>ملاحظات إضافية</SectionTitle>
          <GlassCard style={{ padding: 12 }}>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="مع الطعام / قبل النوم / مع كوب ماء كامل..."
              placeholderTextColor={Theme.textSubtle}
              multiline
              numberOfLines={3}
              style={[styles.input, { textAlign: isRTL() ? 'right' : 'left', minHeight: 70, textAlignVertical: 'top' }]}
            />
          </GlassCard>

          <View style={{ height: 24 }} />
        </ScrollView>

        {/* === Bottom Save bar === */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
          <TouchableOpacity onPress={save} disabled={saving || !name.trim()} style={[styles.saveBtn, (saving || !name.trim()) && { opacity: 0.5 }]} activeOpacity={0.85}>
            {saving ? <ActivityIndicator color="#fff" /> : (
              <>
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>حفظ التذكير</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

function DurationOpt({ active, onPress, icon, label }: { active: boolean; onPress: () => void; icon: React.ReactNode; label: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.durOpt, active && styles.durOptActive]}>
      {icon}
      <Text style={[styles.durOptTxt, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 22, marginBottom: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lbl: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  icSm: { width: 32, height: 32, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icBtn: { padding: 6 },
  input: { borderWidth: 1, borderColor: Theme.borderSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, backgroundColor: Theme.surface, fontSize: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '700' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: Theme.borderSoft },
  timeInput: { flex: 1, borderWidth: 1, borderColor: Theme.borderSoft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, color: Theme.text, backgroundColor: Theme.surface, fontSize: 14 },
  addBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: Theme.primarySoft, marginTop: 22 },
  durOpt: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  durOptActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  durOptTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  bottomBar: { padding: 14, backgroundColor: Theme.surfaceStrong, borderTopWidth: 1, borderColor: Theme.borderSoft },
  saveBtn: { paddingVertical: 14, borderRadius: 14, backgroundColor: Theme.primary, alignItems: 'center', justifyContent: 'center' },
});
