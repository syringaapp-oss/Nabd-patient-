import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Switch } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Clock, Save, X, CalendarX } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

const DAYS = [
  { key: 'sun', name: 'الأحد' }, { key: 'mon', name: 'الاثنين' }, { key: 'tue', name: 'الثلاثاء' },
  { key: 'wed', name: 'الأربعاء' }, { key: 'thu', name: 'الخميس' }, { key: 'fri', name: 'الجمعة' }, { key: 'sat', name: 'السبت' },
];

const ENTITIES = [
  { key: 'lab', label: 'تحاليل' }, { key: 'radiology', label: 'أشعة' },
  { key: 'home_service', label: 'خدمات منزلية' }, { key: 'pharmacy_delivery', label: 'توصيل صيدلية' },
];

export default function AvailabilityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [entity, setEntity] = useState('lab');
  const [sched, setSched] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [blockedInput, setBlockedInput] = useState('');

  const load = useCallback(async () => {
    try { const s = await api.serviceCatalog.getSchedule(entity); setSched(s); } catch {}
    finally { setLoading(false); }
  }, [entity]);
  useEffect(() => { setLoading(true); load(); }, [load]);

  const updateDay = (day: string, start: string, end: string) => {
    setSched((cur: any) => {
      const wk = { ...(cur.weekly || {}) };
      if (!start && !end) delete wk[day];
      else wk[day] = [{ start: start || '09:00', end: end || '17:00' }];
      return { ...cur, weekly: wk };
    });
  };
  const addBlocked = () => {
    if (!blockedInput.match(/^\d{4}-\d{2}-\d{2}$/)) { Alert.alert('تنبيه', 'صيغة التاريخ: YYYY-MM-DD'); return; }
    setSched((cur: any) => ({ ...cur, blocked_dates: [...new Set([...(cur.blocked_dates || []), blockedInput])] }));
    setBlockedInput('');
  };
  const removeBlocked = (d: string) => setSched((cur: any) => ({ ...cur, blocked_dates: (cur.blocked_dates || []).filter((x: string) => x !== d) }));

  const save = async () => {
    try {
      await api.serviceCatalog.setSchedule(entity, {
        weekly: sched.weekly,
        blocked_dates: sched.blocked_dates,
        slot_minutes: Number(sched.slot_minutes) || 30,
        max_per_slot: Number(sched.max_per_slot) || 1,
        coverage_radius_km: Number(sched.coverage_radius_km) || 10,
        is_online: !!sched.is_online,
      });
      Alert.alert('تم', 'تم حفظ الجدولة بنجاح');
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>الجدولة والتوافر</Text><Text style={styles.sub}>أيام العمل، الفترات، الإجازات</Text></View>
        <TouchableOpacity onPress={save} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Save color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 60 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4, marginBottom: 14 }}>
          {ENTITIES.map(e => (
            <TouchableOpacity key={e.key} onPress={() => setEntity(e.key)} style={[styles.chip, entity === e.key && styles.chipActive]}>
              <Text style={[styles.chipTxt, entity === e.key && { color: '#fff' }]}>{e.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading || !sched ? <ActivityIndicator color={Theme.primary} /> : (
          <>
            <GlassCard style={{ padding: 14, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={styles.section}>الإعدادات العامة</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.lbl}>متاح الآن</Text>
                <Switch value={!!sched.is_online} onValueChange={(v) => setSched({ ...sched, is_online: v })} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lbl}>مدة الموعد (د)</Text>
                  <TextInput value={String(sched.slot_minutes || 30)} onChangeText={(v) => setSched({ ...sched, slot_minutes: Number(v) || 30 })} keyboardType="numeric" style={styles.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lbl}>أقصى عدد/موعد</Text>
                  <TextInput value={String(sched.max_per_slot || 1)} onChangeText={(v) => setSched({ ...sched, max_per_slot: Number(v) || 1 })} keyboardType="numeric" style={styles.input} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lbl}>نطاق (كم)</Text>
                  <TextInput value={String(sched.coverage_radius_km || 10)} onChangeText={(v) => setSched({ ...sched, coverage_radius_km: Number(v) || 10 })} keyboardType="numeric" style={styles.input} />
                </View>
              </View>
            </GlassCard>

            <GlassCard style={{ padding: 14, marginBottom: 12 }}>
              <Text style={styles.section}>الجدول الأسبوعي</Text>
              {DAYS.map(d => {
                const block = (sched.weekly?.[d.key]?.[0]) || null;
                return (
                  <View key={d.key} style={styles.dayRow}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12, width: 60 }}>{d.name}</Text>
                    <TextInput value={block?.start || ''} onChangeText={(v) => updateDay(d.key, v, block?.end || '17:00')} placeholder="09:00" placeholderTextColor={Theme.textSubtle} style={[styles.input, { flex: 1, paddingVertical: 6 }]} />
                    <Text style={{ color: Theme.textMuted }}>→</Text>
                    <TextInput value={block?.end || ''} onChangeText={(v) => updateDay(d.key, block?.start || '09:00', v)} placeholder="17:00" placeholderTextColor={Theme.textSubtle} style={[styles.input, { flex: 1, paddingVertical: 6 }]} />
                    <Switch value={!!block} onValueChange={(v) => updateDay(d.key, v ? '09:00' : '', v ? '17:00' : '')} />
                  </View>
                );
              })}
            </GlassCard>

            <GlassCard style={{ padding: 14, marginBottom: 12 }}>
              <Text style={styles.section}>أيام إجازة (YYYY-MM-DD)</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput value={blockedInput} onChangeText={setBlockedInput} placeholder="2026-01-15" style={[styles.input, { flex: 1 }]} />
                <TouchableOpacity onPress={addBlocked} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><CalendarX color="#fff" size={16} /></TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {(sched.blocked_dates || []).map((d: string) => (
                  <TouchableOpacity key={d} onPress={() => removeBlocked(d)} style={styles.blockedChip}>
                    <Text style={{ color: Theme.danger, fontSize: 11, fontWeight: '900' }}>{d}</Text>
                    <X color={Theme.danger} size={12} />
                  </TouchableOpacity>
                ))}
              </View>
            </GlassCard>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: Theme.text, fontSize: 12, borderWidth: 1, borderColor: Theme.borderSoft, textAlign: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 12, fontWeight: '900' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  blockedChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.dangerSoft },
});
