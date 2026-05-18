import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Switch, Alert, ActivityIndicator, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, FlaskConical, Scan, Edit3, Trash2, X, Check } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

type Kind = 'lab' | 'radiology';

const LAB_CATEGORIES = ['blood', 'hormones', 'diabetes', 'vitamins', 'cardiac', 'kidney', 'liver'];
const RAD_MODALITIES = ['xray', 'ct', 'mri', 'ultrasound', 'mammography', 'dexa'];

export default function ProviderCatalogScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>('lab');
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);

  const load = useCallback(async () => {
    try { const l = await api.serviceCatalog.mine(kind); setList(l as any); } catch {}
    finally { setLoading(false); }
  }, [kind]);
  useEffect(() => { setLoading(true); load(); }, [load]);

  const openNew = () => setEditing({ name_ar: '', name_en: '', price: 0, category: kind === 'lab' ? 'blood' : undefined, modality: kind === 'radiology' ? 'xray' : undefined, fasting_required: false, home_visit_supported: false, active: true, preparation_ar: [] });
  const openEdit = (s: any) => setEditing({ ...s });
  const save = async () => {
    if (!editing.name_ar?.trim()) { Alert.alert('تنبيه', 'اسم الخدمة مطلوب'); return; }
    try {
      if (editing.id) await api.serviceCatalog.update(kind, editing.id, editing);
      else await api.serviceCatalog.create(kind, editing);
      setEditing(null); load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
  };
  const toggleActive = async (s: any) => {
    try { await api.serviceCatalog.toggle(kind, s.id, !s.active); load(); } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); }
  };
  const del = async (s: any) => {
    Alert.alert('حذف', `هل تريد حذف "${s.name_ar}"؟`, [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => { try { await api.serviceCatalog.del(kind, s.id); load(); } catch (e: any) { Alert.alert('خطأ', e?.message || 'failed'); } }}]);
  };

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>كتالوج الخدمات</Text><Text style={styles.sub}>إدارة خدماتك المعروضة</Text></View>
        <TouchableOpacity onPress={openNew} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Plus color="#fff" size={20} /></TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, padding: 14 }}>
        <TouchableOpacity onPress={() => setKind('lab')} style={[styles.tab, kind === 'lab' && styles.tabActive]}>
          <FlaskConical color={kind === 'lab' ? '#fff' : Theme.primary} size={14} />
          <Text style={[styles.tabTxt, kind === 'lab' && { color: '#fff' }]}>تحاليل</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setKind('radiology')} style={[styles.tab, kind === 'radiology' && styles.tabActive]}>
          <Scan color={kind === 'radiology' ? '#fff' : Theme.primary} size={14} />
          <Text style={[styles.tabTxt, kind === 'radiology' && { color: '#fff' }]}>أشعة</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/(provider)/control/availability' as any)} style={[styles.tab, { backgroundColor: Theme.accentSoft }]}>
          <Edit3 color={Theme.accent} size={14} />
          <Text style={[styles.tabTxt, { color: Theme.accent }]}>جدولي</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 80 }}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : list.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <Text style={{ color: Theme.textMuted, fontWeight: '900' }}>لا توجد خدمات بعد</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 6 }}>اضغط على + لإضافة أول خدمة</Text>
          </GlassCard>
        ) : list.map((s: any) => (
          <GlassCard key={s.id} style={{ padding: 12, marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{s.name_ar}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{s.price} ر.س · {kind === 'lab' ? s.category : s.modality}{s.home_visit_supported ? ' · زيارة منزلية' : ''}{s.fasting_required ? ' · صيام مطلوب' : ''}</Text>
                <Text style={{ color: s.approved === false ? Theme.warning || '#F59E0B' : Theme.success, fontSize: 10, marginTop: 2 }}>{s.approved === false ? 'بانتظار موافقة الإدارة' : (s.active ? 'نشط' : 'معطل')}</Text>
              </View>
              <Switch value={!!s.active} onValueChange={() => toggleActive(s)} />
              <TouchableOpacity onPress={() => openEdit(s)} style={styles.miniBtn}><Edit3 color={Theme.primary} size={14} /></TouchableOpacity>
              <TouchableOpacity onPress={() => del(s)} style={[styles.miniBtn, { backgroundColor: Theme.dangerSoft }]}><Trash2 color={Theme.danger} size={14} /></TouchableOpacity>
            </View>
          </GlassCard>
        ))}
      </ScrollView>

      <Modal visible={!!editing} animationType="slide" transparent onRequestClose={() => setEditing(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderColor: Theme.borderSoft }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16, flex: 1 }}>{editing?.id ? 'تعديل خدمة' : 'خدمة جديدة'}</Text>
              <TouchableOpacity onPress={() => setEditing(null)} style={styles.miniBtn}><X color={Theme.text} size={16} /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 30 }}>
              {editing && (
                <>
                  <Text style={styles.lbl}>اسم الخدمة (عربي)</Text>
                  <TextInput value={editing.name_ar} onChangeText={(v) => setEditing({ ...editing, name_ar: v })} style={styles.input} textAlign="right" />
                  <Text style={styles.lbl}>اسم الخدمة (انجليزي)</Text>
                  <TextInput value={editing.name_en || ''} onChangeText={(v) => setEditing({ ...editing, name_en: v })} style={styles.input} />
                  <Text style={styles.lbl}>السعر (ر.س)</Text>
                  <TextInput value={String(editing.price)} onChangeText={(v) => setEditing({ ...editing, price: Number(v) || 0 })} keyboardType="numeric" style={styles.input} />
                  {kind === 'lab' ? (
                    <>
                      <Text style={styles.lbl}>الفئة</Text>
                      <ScrollView horizontal contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>{LAB_CATEGORIES.map(c => (
                        <TouchableOpacity key={c} onPress={() => setEditing({ ...editing, category: c })} style={[styles.chip, editing.category === c && styles.chipActive]}><Text style={[styles.chipTxt, editing.category === c && { color: '#fff' }]}>{c}</Text></TouchableOpacity>
                      ))}</ScrollView>
                    </>
                  ) : (
                    <>
                      <Text style={styles.lbl}>طريقة التصوير</Text>
                      <ScrollView horizontal contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>{RAD_MODALITIES.map(c => (
                        <TouchableOpacity key={c} onPress={() => setEditing({ ...editing, modality: c })} style={[styles.chip, editing.modality === c && styles.chipActive]}><Text style={[styles.chipTxt, editing.modality === c && { color: '#fff' }]}>{c.toUpperCase()}</Text></TouchableOpacity>
                      ))}</ScrollView>
                      <Text style={styles.lbl}>الجزء المصور</Text>
                      <TextInput value={editing.body_part || ''} onChangeText={(v) => setEditing({ ...editing, body_part: v })} placeholder="الصدر، البطن، ..." style={styles.input} textAlign="right" />
                    </>
                  )}
                  <View style={styles.switchRow}><Text style={styles.switchLbl}>صيام مطلوب</Text><Switch value={!!editing.fasting_required} onValueChange={(v) => setEditing({ ...editing, fasting_required: v })} /></View>
                  <View style={styles.switchRow}><Text style={styles.switchLbl}>دعم زيارة منزلية</Text><Switch value={!!editing.home_visit_supported} onValueChange={(v) => setEditing({ ...editing, home_visit_supported: v })} /></View>
                  <View style={styles.switchRow}><Text style={styles.switchLbl}>نشط</Text><Switch value={editing.active !== false} onValueChange={(v) => setEditing({ ...editing, active: v })} /></View>
                  <Text style={styles.lbl}>وقت المعالجة (ساعة)</Text>
                  <TextInput value={String(editing.turnaround_hours || 24)} onChangeText={(v) => setEditing({ ...editing, turnaround_hours: Number(v) || 24 })} keyboardType="numeric" style={styles.input} />
                  <Text style={styles.lbl}>تعليمات التحضير (مفصولة بـ |)</Text>
                  <TextInput value={(editing.preparation_ar || []).join(' | ')} onChangeText={(v) => setEditing({ ...editing, preparation_ar: v.split('|').map(x => x.trim()).filter(Boolean) })} style={styles.input} textAlign="right" multiline />
                  <TouchableOpacity onPress={save} style={styles.saveBtn}><Check color="#fff" size={18} /><Text style={{ color: '#fff', fontWeight: '900' }}>حفظ</Text></TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  miniBtn: { width: 32, height: 32, borderRadius: 9, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: Theme.primarySoft, borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.primary, fontWeight: '900', fontSize: 12 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: Theme.bgSoft },
  chipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  chipTxt: { color: Theme.text, fontSize: 11, fontWeight: '900' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  switchLbl: { color: Theme.text, fontSize: 13, fontWeight: '700' },
  saveBtn: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Theme.primary, paddingVertical: 14, borderRadius: 12 },
});
