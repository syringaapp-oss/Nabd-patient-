import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, RefreshControl, Switch, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Pill, CheckCircle2, Clock as ClockIcon, Plus, Trash2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

export default function RemindersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [dose, setDose] = useState('1 حبة');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await api.health.reminders(false) || []); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!name.trim()) { Alert.alert(t('health.rem.medicine')); return; }
    if (!times.length) { Alert.alert(t('health.rem.times')); return; }
    setSaving(true);
    try {
      await api.health.createReminder({ medicine_name_ar: name.trim(), dose: dose.trim() || '1', times });
      setShowNew(false); setName(''); setDose('1 حبة'); setTimes(['08:00']);
      load();
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
    finally { setSaving(false); }
  };

  const log = async (id: string, status: 'taken' | 'skipped', time_key: string) => {
    try { await api.health.logReminder(id, status, time_key); load(); } catch {}
  };
  const toggle = async (id: string, active: boolean) => { try { await api.health.toggleReminder(id, active); load(); } catch {} };
  const remove = async (id: string) => { try { await api.health.deleteReminder(id); load(); } catch {} };

  const addTime = () => setTimes([...times, '12:00']);
  const removeTime = (i: number) => setTimes(times.filter((_, idx) => idx !== i));
  const updTime = (i: number, v: string) => setTimes(times.map((t2, idx) => (idx === i ? v : t2)));

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>{t('health.rem.section')}</Text>
        <TouchableOpacity onPress={() => router.push('/health/reminders/add' as any)} style={[styles.iconBtn, { backgroundColor: Theme.primarySoft }]}>
          <Plus color={Theme.primary} size={18} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : items.length === 0 ? (
          <GlassCard style={{ padding: 24, marginTop: 12 }}>
            <Text style={{ color: Theme.textMuted, textAlign: 'center' }}>{t('health.rem.no_active')}</Text>
          </GlassCard>
        ) : (
          <View style={{ gap: 10 }}>
            {items.map((r) => (
              <GlassCard key={r.id} style={{ padding: 14, opacity: r.active ? 1 : 0.55 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={styles.icBox}><Pill color={Theme.success} size={20} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15 }}>{r.medicine_name_ar}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{r.dose} • {r.times.join(' / ')}</Text>
                  </View>
                  <Switch value={r.active} onValueChange={(v) => toggle(r.id, v)} />
                </View>
                {r.active && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {r.times.map((tm: string) => (
                      <View key={tm} style={styles.timeRow}>
                        <ClockIcon color={Theme.textMuted} size={12} />
                        <Text style={{ color: Theme.text, fontSize: 11, fontWeight: '700' }}>{tm}</Text>
                        <TouchableOpacity onPress={() => log(r.id, 'taken', tm)} style={[styles.miniBtn, { backgroundColor: Theme.successSoft }]}><CheckCircle2 color={Theme.success} size={11} /><Text style={[styles.miniTxt, { color: Theme.success }]}>{t('health.rem.taken')}</Text></TouchableOpacity>
                        <TouchableOpacity onPress={() => log(r.id, 'skipped', tm)} style={[styles.miniBtn, { backgroundColor: Theme.bgSoft }]}><Text style={[styles.miniTxt, { color: Theme.textMuted }]}>{t('health.rem.skip')}</Text></TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
                <TouchableOpacity onPress={() => remove(r.id)} style={{ alignSelf: 'flex-end', marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Trash2 color={Theme.danger} size={13} />
                  <Text style={{ color: Theme.danger, fontSize: 11, fontWeight: '700' }}>حذف</Text>
                </TouchableOpacity>
              </GlassCard>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={showNew} animationType="slide" transparent onRequestClose={() => setShowNew(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalRoot}>
          <TouchableOpacity activeOpacity={1} onPress={() => setShowNew(false)} style={styles.backdrop} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('health.rem.title')}</Text>
            <Text style={styles.lbl}>{t('health.rem.medicine')}</Text>
            <TextInput value={name} onChangeText={setName} placeholder="بانادول" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />
            <Text style={styles.lbl}>{t('health.rem.dose')}</Text>
            <TextInput value={dose} onChangeText={setDose} placeholder="1 حبة" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />
            <Text style={styles.lbl}>{t('health.rem.times')}</Text>
            {times.map((tm, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <TextInput value={tm} onChangeText={(v) => updTime(idx, v)} placeholder="08:00" style={[styles.input, { flex: 1, marginBottom: 0 }]} />
                {times.length > 1 && <TouchableOpacity onPress={() => removeTime(idx)}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>}
              </View>
            ))}
            <TouchableOpacity onPress={addTime} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
              <Text style={{ color: Theme.primary, fontWeight: '800' }}>{t('health.rem.add_time')}</Text>
            </TouchableOpacity>
            <PrimaryButton title={saving ? '...' : t('health.rem.save')} onPress={create} disabled={saving} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.successSoft, alignItems: 'center', justifyContent: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: Theme.bgSoft },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  miniTxt: { fontSize: 10, fontWeight: '800' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  modalTitle: { color: Theme.text, fontWeight: '900', fontSize: 18, marginBottom: 14 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 4, marginTop: 6 },
  input: { color: Theme.text, fontSize: 14, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft, marginBottom: 8 },
});
