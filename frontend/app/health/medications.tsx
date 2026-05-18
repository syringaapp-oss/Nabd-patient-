import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Modal, TextInput, Alert, FlatList, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Pill, Plus, Trash2, CheckCircle2, X, Edit3, Repeat, AlertTriangle, Clock, Check } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

function todayKey() {
  const d = new Date(); return d.toISOString().slice(0, 10);
}

function adherence7d(reminders: any[]): { taken: number; total: number; pct: number } {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let taken = 0, total = 0;
  for (const r of reminders) {
    if (!r.active) continue;
    const expectedPerDay = (r.times || []).length || 1;
    total += expectedPerDay * 7;
    const logs = (r.log || []).filter((l: any) => new Date(l.at).getTime() >= cutoff && l.status === 'taken');
    taken += logs.length;
  }
  if (total === 0) return { taken: 0, total: 0, pct: 0 };
  return { taken, total, pct: Math.min(100, Math.round((taken / total) * 100)) };
}

export default function Medications() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [reminders, setReminders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState<{ open: boolean; editing?: any }>({ open: false });

  const load = useCallback(async () => {
    try {
      const r = await api.health.reminders(true);
      setReminders(Array.isArray(r) ? r : []);
    } catch { setReminders([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const adherence = useMemo(() => adherence7d(reminders), [reminders]);
  const chronicCount = reminders.filter(r => r.chronic).length;
  const refillSoon = reminders.filter(r => r.chronic && r.refill_date && new Date(r.refill_date).getTime() - Date.now() < 5 * 24 * 60 * 60 * 1000);

  const log = async (id: string, status: 'taken' | 'skipped', tk: string) => {
    try { await api.health.logReminder(id, status, tk); await load(); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
  };

  const remove = (id: string) => {
    Alert.alert('حذف تذكير', 'هل أنت متأكد؟', [
      { text: 'تراجع', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        await api.health.deleteReminder(id); await load();
      } },
    ]);
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>أدويتي</Text>
        <TouchableOpacity onPress={() => setModal({ open: true })} style={[styles.iconBtn, { backgroundColor: Theme.primary, borderColor: Theme.primary }]}><Plus color="#fff" size={18} /></TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
        >
          {/* Adherence ring */}
          <GlassCard style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 } as any}>
            <View style={styles.ring}>
              <Text style={styles.ringPct}>{adherence.pct}%</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.h2}>الالتزام أسبوعياً</Text>
              <Text style={styles.h3}>{adherence.taken} جرعة من أصل {adherence.total}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <Text style={[styles.chip, { backgroundColor: Theme.primarySoft, color: Theme.primary }]}>{reminders.filter(r => r.active).length} دواء</Text>
                {chronicCount > 0 && <Text style={[styles.chip, { backgroundColor: Theme.warningSoft, color: Theme.warning }]}>{chronicCount} مزمن</Text>}
              </View>
            </View>
          </GlassCard>

          {refillSoon.length > 0 && (
            <View style={styles.warnBanner}>
              <AlertTriangle color={Theme.warning} size={14} />
              <Text style={styles.warnTxt}>{refillSoon.length} دواء مزمن يحتاج إعادة صرف قريباً</Text>
              <TouchableOpacity onPress={() => router.push('/pharmacy/reorder' as any)}><Text style={styles.warnLink}>اطلب الآن</Text></TouchableOpacity>
            </View>
          )}

          <Text style={styles.section}>الادوية ({reminders.length})</Text>
          {reminders.length === 0 && (
            <GlassCard style={{ padding: 24, alignItems: 'center' } as any}>
              <Pill color={Theme.textSubtle} size={28} />
              <Text style={{ color: Theme.text, fontWeight: '900', marginTop: 10 }}>لا توجد أدوية مسجلة</Text>
              <TouchableOpacity onPress={() => setModal({ open: true })} style={[styles.addBtn, { marginTop: 14 }]}><Plus color="#fff" size={14} /><Text style={styles.addBtnTxt}>أضف دواء</Text></TouchableOpacity>
            </GlassCard>
          )}
          {reminders.map((r) => {
            const t = (r.times && r.times[0]) || '—';
            const takenToday = (r.log || []).filter((l: any) => l.status === 'taken' && new Date(l.at).toISOString().slice(0, 10) === todayKey()).length;
            const expected = (r.times || []).length || 1;
            return (
              <GlassCard key={r.id} style={{ padding: 12, marginTop: 8 } as any}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.pillIcon, { backgroundColor: r.chronic ? Theme.warningSoft : Theme.primarySoft }]}>
                    {r.chronic ? <Repeat color={Theme.warning} size={16} /> : <Pill color={Theme.primary} size={16} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mName}>{r.medicine_name_ar || r.medicine_name_en}</Text>
                    <Text style={styles.mSub}>{r.dose} · {(r.times || []).join(' · ') || '—'}</Text>
                    <Text style={styles.mProgress}>اليوم: {takenToday}/{expected} جرعة</Text>
                  </View>
                  <TouchableOpacity onPress={() => setModal({ open: true, editing: r })} style={styles.iconSmall}><Edit3 color={Theme.text} size={14} /></TouchableOpacity>
                  <TouchableOpacity onPress={() => remove(r.id)} style={styles.iconSmall}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
                </View>
                <View style={styles.takenRow}>
                  {(r.times || ['—']).map((tm: string) => {
                    const isTaken = (r.log || []).some((l: any) => l.status === 'taken' && l.time_key === tm && new Date(l.at).toISOString().slice(0, 10) === todayKey());
                    return (
                      <TouchableOpacity key={tm} onPress={() => !isTaken && log(r.id, 'taken', tm)} disabled={isTaken} style={[styles.timeBtn, isTaken && styles.timeBtnTaken]}>
                        {isTaken ? <Check color={'#fff'} size={11} /> : <Clock color={Theme.primary} size={11} />}
                        <Text style={[styles.timeBtnTxt, isTaken && { color: '#fff' }]}>{tm}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {r.chronic && r.pills_remaining ? (
                  <Text style={styles.refillNote}>متبقي: {r.pills_remaining} جرعة{r.refill_date ? ` · إعادة الصرف ${new Date(r.refill_date).toLocaleDateString('ar')}` : ''}</Text>
                ) : null}
              </GlassCard>
            );
          })}
        </ScrollView>
      )}

      {modal.open && <ReminderEditor existing={modal.editing} onClose={() => setModal({ open: false })} onSaved={() => { setModal({ open: false }); load(); }} />}
    </ScreenGradient>
  );
}

function ReminderEditor({ existing, onClose, onSaved }: any) {
  const [name, setName] = useState(existing?.medicine_name_ar || '');
  const [dose, setDose] = useState(existing?.dose || '1 قرص');
  const [times, setTimes] = useState<string>((existing?.times || ['08:00']).join(','));
  const [chronic, setChronic] = useState<boolean>(!!existing?.chronic);
  const [pillsRemaining, setPillsRemaining] = useState<string>(existing?.pills_remaining ? String(existing.pills_remaining) : '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) { Alert.alert('خطأ', 'أدخل اسم الدواء'); return; }
    setBusy(true);
    try {
      const timesArr = times.split(/[\s,]+/).filter(t => /^\d{1,2}:\d{2}$/.test(t.trim()));
      const payload: any = {
        medicine_name_ar: name.trim(),
        dose: dose.trim(),
        times: timesArr.length ? timesArr : ['08:00'],
        frequency: 'daily',
        chronic,
        pills_remaining: pillsRemaining ? parseInt(pillsRemaining, 10) : 0,
      };
      if (chronic && pillsRemaining) {
        const dosesPerDay = (payload.times || ['08:00']).length;
        const daysLeft = Math.floor(parseInt(pillsRemaining, 10) / dosesPerDay);
        payload.refill_date = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000).toISOString();
      }
      if (existing) await api.health.updateReminder(existing.id, payload);
      else await api.health.createReminder(payload);
      onSaved();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(false); }
  };

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>{existing ? 'تعديل دواء' : 'دواء جديد'}</Text>
            <TouchableOpacity onPress={onClose}><X color={Theme.text} size={20} /></TouchableOpacity>
          </View>
          <ScrollView>
            <Text style={styles.fieldLbl}>اسم الدواء</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} textAlign="right" placeholder="مثال: بانادول" placeholderTextColor={Theme.textSubtle} />
            <Text style={styles.fieldLbl}>الجرعة</Text>
            <TextInput value={dose} onChangeText={setDose} style={styles.input} textAlign="right" placeholder="مثال: 1 قرص" placeholderTextColor={Theme.textSubtle} />
            <Text style={styles.fieldLbl}>أوقات الجرعات (مفصولة بفاصلة)</Text>
            <TextInput value={times} onChangeText={setTimes} style={styles.input} textAlign="right" placeholder="08:00, 14:00, 20:00" placeholderTextColor={Theme.textSubtle} />

            <View style={styles.chronicRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLbl}>دواء مزمن (إعادة صرف شهري)</Text>
                <Text style={styles.fieldHint}>سنرسل لك تنبيهاً قبل انتهاء الدواء</Text>
              </View>
              <Switch value={chronic} onValueChange={setChronic} trackColor={{ true: Theme.warning, false: Theme.borderSoft }} />
            </View>

            {chronic && (
              <>
                <Text style={styles.fieldLbl}>عدد الجرعات المتبقية</Text>
                <TextInput value={pillsRemaining} onChangeText={setPillsRemaining} keyboardType="number-pad" style={styles.input} textAlign="right" placeholder="30" placeholderTextColor={Theme.textSubtle} />
              </>
            )}
          </ScrollView>
          <TouchableOpacity disabled={busy} onPress={save} style={[styles.saveBtn]}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveTxt}>{existing ? 'حفظ التغييرات' : 'إضافة الدواء'}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  ring: { width: 76, height: 76, borderRadius: 38, borderWidth: 6, borderColor: Theme.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.primarySoft },
  ringPct: { color: Theme.primary, fontWeight: '900', fontSize: 18 },
  h2: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  h3: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, fontSize: 10, fontWeight: '900', overflow: 'hidden' },
  warnBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: Theme.warningSoft, borderRadius: 10, marginTop: 10 },
  warnTxt: { color: Theme.warning, fontSize: 11, flex: 1, fontWeight: '700' },
  warnLink: { color: Theme.primary, fontSize: 11, fontWeight: '900' },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 6 },
  pillIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mName: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  mSub: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  mProgress: { color: Theme.primary, fontSize: 11, marginTop: 3, fontWeight: '700' },
  iconSmall: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Theme.bgSoft },
  takenRow: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  timeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: Theme.primary, backgroundColor: Theme.surface },
  timeBtnTaken: { backgroundColor: Theme.success, borderColor: Theme.success },
  timeBtnTxt: { color: Theme.primary, fontSize: 10, fontWeight: '900' },
  refillNote: { color: Theme.warning, fontSize: 10, fontWeight: '700', marginTop: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.primary },
  addBtnTxt: { color: '#fff', fontWeight: '900' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, maxHeight: '85%' },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  modalTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  fieldLbl: { color: Theme.text, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  fieldHint: { color: Theme.textMuted, fontSize: 10, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  chronicRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 10, backgroundColor: Theme.surface, borderRadius: 10 },
  saveBtn: { padding: 14, borderRadius: 12, backgroundColor: Theme.primary, alignItems: 'center', marginTop: 14 },
  saveTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
});
