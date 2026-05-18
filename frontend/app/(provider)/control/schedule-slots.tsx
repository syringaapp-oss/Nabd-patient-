import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Plus, Trash2, Edit3, Clock, Power } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, AVAILABILITY_LABEL_AR } from '@/src/api/provider';

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export default function ScheduleSlotsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sl, av] = await Promise.all([providerApi.scheduleSlots.list(), providerApi.availability.get()]);
      setSlots(sl || []); setAvailability(av);
    } catch { setSlots([]); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (form: any) => {
    setBusy(true);
    try { await providerApi.scheduleSlots.upsert(form); setEditing(null); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل الحفظ'); }
    finally { setBusy(false); }
  };

  const remove = (id: string) => {
    Alert.alert('حذف', 'هل تريد حذف هذه الفترة؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        try { await providerApi.scheduleSlots.delete(id); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message); }
      } },
    ]);
  };

  const toggleDuty = async () => {
    if (!availability) return;
    const next = availability.status === 'accepting_orders' || availability.status === 'online' ? 'offline' : 'accepting_orders';
    try { setAvailability(await providerApi.availability.set({ status: next })); } catch (e: any) { Alert.alert('خطأ', e?.message); }
  };

  const isOnDuty = availability?.status === 'accepting_orders' || availability?.status === 'online';
  const dutyColor = isOnDuty ? Theme.success : Theme.textMuted;
  const dutyBg = isOnDuty ? Theme.successSoft : Theme.bgSoft;

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>ساعات الدوام</Text>
        <TouchableOpacity onPress={() => setEditing({ day_of_week: 0, start_time: '08:00', end_time: '22:00', slot_duration_minutes: 30, capacity_per_slot: 1, active: true })} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Plus color={'#fff'} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}>
        {/* DUTY TOGGLE */}
        <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center' }}>
          <View style={[styles.dutyDot, { backgroundColor: dutyColor }]} />
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={styles.dutyLabel}>حالتي الحالية</Text>
            <Text style={[styles.dutyValue, { color: dutyColor }]}>{AVAILABILITY_LABEL_AR[availability?.status || 'offline']}</Text>
          </View>
          <TouchableOpacity onPress={toggleDuty} style={[styles.dutyBtn, { backgroundColor: dutyBg, borderColor: dutyColor + '40' }]}>
            <Power color={dutyColor} size={14} />
            <Text style={[styles.dutyBtnTxt, { color: dutyColor }]}>{isOnDuty ? 'إنهاء الدوام' : 'بدء الدوام'}</Text>
          </TouchableOpacity>
        </GlassCard>

        {/* WEEKLY GRID */}
        <Text style={styles.section}>جدول أسبوعي</Text>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 20 }} /> : (
          DAYS_AR.map((dayLabel, dow) => {
            const daySlots = slots.filter((s) => s.day_of_week === dow);
            return (
              <View key={dow} style={styles.dayBlock}>
                <View style={styles.dayHeader}>
                  <Text style={styles.dayName}>{dayLabel}</Text>
                  <TouchableOpacity onPress={() => setEditing({ day_of_week: dow, start_time: '08:00', end_time: '22:00', slot_duration_minutes: 30, capacity_per_slot: 1, active: true })}>
                    <Plus color={Theme.primary} size={16} />
                  </TouchableOpacity>
                </View>
                {daySlots.length === 0 ? (
                  <Text style={styles.emptyDay}>لا توجد فترات عمل</Text>
                ) : daySlots.map((s) => (
                  <View key={s.id} style={styles.slotRow}>
                    <Clock color={s.active === false ? Theme.textSubtle : Theme.primary} size={14} />
                    <Text style={[styles.slotTime, s.active === false && { color: Theme.textSubtle, textDecorationLine: 'line-through' }]}>{s.start_time} – {s.end_time}</Text>
                    <Text style={styles.slotMeta}>سعة: {s.capacity_per_slot} · فترة {s.slot_duration_minutes} د</Text>
                    <TouchableOpacity onPress={() => setEditing(s)} style={styles.miniBtn}><Edit3 color={Theme.primary} size={12} /></TouchableOpacity>
                    <TouchableOpacity onPress={() => remove(s.id)} style={styles.miniBtn}><Trash2 color={Theme.danger} size={12} /></TouchableOpacity>
                  </View>
                ))}
              </View>
            );
          })
        )}
      </ScrollView>

      <SlotEditor open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={save} loading={busy} />
    </ScreenGradient>
  );
}

function SlotEditor({ open, initial, onClose, onSave, loading }: any) {
  const [dow, setDow] = useState(0);
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('22:00');
  const [duration, setDuration] = useState('30');
  const [capacity, setCapacity] = useState('1');
  const [active, setActive] = useState(true);
  useEffect(() => {
    if (!initial) return;
    setDow(initial.day_of_week ?? 0);
    setStart(initial.start_time || '08:00');
    setEnd(initial.end_time || '22:00');
    setDuration(String(initial.slot_duration_minutes || 30));
    setCapacity(String(initial.capacity_per_slot || 1));
    setActive(initial.active !== false);
  }, [initial]);
  const submit = () => {
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) { Alert.alert('تنبيه', 'الوقت بصيغة HH:MM'); return; }
    onSave({ id: initial?.id, day_of_week: dow, start_time: start, end_time: end, slot_duration_minutes: Number(duration) || 30, capacity_per_slot: Number(capacity) || 1, active });
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
        <ScrollView style={styles.modalCard} contentContainerStyle={{ paddingBottom: 20 }}>
          <Text style={styles.modalTitle}>{initial?.id ? 'تعديل فترة' : 'إضافة فترة'}</Text>

          <Text style={styles.fieldLabel}>اليوم</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {DAYS_AR.map((d, i) => (
              <TouchableOpacity key={i} onPress={() => setDow(i)} style={[styles.dayPill, dow === i && styles.dayPillActive]}>
                <Text style={[styles.dayPillTxt, dow === i && { color: '#fff' }]}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>بداية</Text>
              <TextInput value={start} onChangeText={setStart} placeholder="08:00" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="center" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>نهاية</Text>
              <TextInput value={end} onChangeText={setEnd} placeholder="22:00" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="center" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>مدة الحجز (د)</Text>
              <TextInput value={duration} onChangeText={setDuration} keyboardType="numeric" style={styles.input} textAlign="right" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>السعة</Text>
              <TextInput value={capacity} onChangeText={setCapacity} keyboardType="numeric" style={styles.input} textAlign="right" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 12 }}>
            <Switch value={active} onValueChange={setActive} />
            <Text style={{ color: Theme.text, fontWeight: '700' }}>تفعيل الفترة</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <TouchableOpacity onPress={onClose} style={[styles.modalBtn, { backgroundColor: Theme.bgSoft }]}><Text style={{ color: Theme.textMuted, fontWeight: '900' }}>إلغاء</Text></TouchableOpacity>
            <TouchableOpacity disabled={loading} onPress={submit} style={[styles.modalBtn, { backgroundColor: Theme.primary, flex: 1.5 }]}>
              {loading ? <ActivityIndicator color={'#fff'} /> : <Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  dutyDot: { width: 14, height: 14, borderRadius: 999 },
  dutyLabel: { color: Theme.textMuted, fontSize: 11 },
  dutyValue: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  dutyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  dutyBtnTxt: { fontSize: 12, fontWeight: '900' },
  section: { color: Theme.textMuted, fontSize: 11, fontWeight: '900', marginTop: 18, marginBottom: 4 },
  dayBlock: { marginTop: 10, padding: 12, backgroundColor: Theme.surface, borderRadius: 14, borderWidth: 1, borderColor: Theme.borderSoft },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  emptyDay: { color: Theme.textSubtle, fontSize: 11, marginTop: 6 },
  slotRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  slotTime: { color: Theme.text, fontSize: 12, fontWeight: '800' },
  slotMeta: { color: Theme.textSubtle, fontSize: 10, flex: 1 },
  miniBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
  modalTitle: { color: Theme.text, fontSize: 18, fontWeight: '900' },
  fieldLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  dayPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  dayPillActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  dayPillTxt: { color: Theme.text, fontSize: 11, fontWeight: '800' },
  modalBtn: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
