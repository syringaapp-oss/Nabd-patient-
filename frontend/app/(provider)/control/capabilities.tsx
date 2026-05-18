import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, FlatList, Modal, TextInput, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Plus, Trash2, Edit3, Pill, FlaskConical, Scan, Stethoscope, Home as HomeIcon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

type TabKey = 'pharmacy' | 'lab' | 'radiology' | 'doctor' | 'homeCare';

const TABS: Array<{ key: TabKey; label: string; icon: any; color: string }> = [
  { key: 'pharmacy', label: 'صيدلية', icon: Pill, color: Theme.accent },
  { key: 'lab', label: 'مختبر', icon: FlaskConical, color: Theme.primary },
  { key: 'radiology', label: 'أشعة', icon: Scan, color: Theme.purple },
  { key: 'doctor', label: 'استشارات', icon: Stethoscope, color: Theme.pink },
  { key: 'homeCare', label: 'رعاية منزلية', icon: HomeIcon, color: Theme.warning },
];

const FIELDS: Record<TabKey, Array<{ key: string; label: string; type?: 'text' | 'number' | 'bool'; placeholder?: string; required?: boolean }>> = {
  pharmacy: [
    { key: 'sku', label: 'SKU رمز الصنف', required: true, placeholder: 'e.g. PAN500' },
    { key: 'name_ar', label: 'الاسم بالعربي', required: true, placeholder: 'e.g. بانادول 500' },
    { key: 'category', label: 'الفئة', placeholder: 'OTC / Rx' },
    { key: 'stock', label: 'المخزون', type: 'number', placeholder: '100' },
    { key: 'price', label: 'السعر (SAR)', type: 'number', required: true, placeholder: '12' },
    { key: 'available', label: 'متاح', type: 'bool' },
  ],
  lab: [
    { key: 'code', label: 'رمز التحليل', required: true, placeholder: 'e.g. CBC' },
    { key: 'name_ar', label: 'اسم التحليل', required: true, placeholder: 'e.g. صورة دم كاملة' },
    { key: 'sample_type', label: 'نوع العينة', placeholder: 'blood / urine / swab' },
    { key: 'turnaround_hours', label: 'مدة النتيجة (ساعة)', type: 'number', placeholder: '24' },
    { key: 'home_collection_supported', label: 'سحب منزلي', type: 'bool' },
    { key: 'price', label: 'السعر (SAR)', type: 'number', required: true, placeholder: '50' },
    { key: 'available', label: 'متاح', type: 'bool' },
  ],
  radiology: [
    { key: 'scan_type', label: 'نوع الفحص', required: true, placeholder: 'MRI / CT / XRAY / US' },
    { key: 'body_part', label: 'المنطقة', required: true, placeholder: 'lumbar_spine' },
    { key: 'name_ar', label: 'العنوان', placeholder: 'MRI أسفل الظهر' },
    { key: 'contrast_supported', label: 'دعم الصبغة', type: 'bool' },
    { key: 'price', label: 'السعر (SAR)', type: 'number', required: true, placeholder: '950' },
    { key: 'available', label: 'متاح', type: 'bool' },
  ],
  doctor: [
    { key: 'consultation_type', label: 'نوع الجلسة', required: true, placeholder: 'video / voice / chat / clinic / home' },
    { key: 'specialty', label: 'التخصص', required: true, placeholder: 'general / cardiology' },
    { key: 'duration_minutes', label: 'المدة (دقيقة)', type: 'number', placeholder: '30' },
    { key: 'price', label: 'السعر (SAR)', type: 'number', required: true, placeholder: '180' },
    { key: 'available', label: 'متاح', type: 'bool' },
  ],
  homeCare: [
    { key: 'service_type', label: 'نوع الخدمة', required: true, placeholder: 'nursing_visit / physio / wound_care' },
    { key: 'name_ar', label: 'الاسم', placeholder: 'زيارة تمريض' },
    { key: 'min_hours', label: 'الحد الأدنى (ساعة)', type: 'number', placeholder: '1' },
    { key: 'hourly_price', label: 'سعر الساعة (SAR)', type: 'number', required: true, placeholder: '120' },
    { key: 'available', label: 'متاح', type: 'bool' },
  ],
};

export default function Capabilities() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabKey>('pharmacy');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await (providerApi.capabilities as any)[tab].list();
      setItems(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.warn('cap load failed', e?.message);
      setItems([]);
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const save = async (form: any) => {
    setBusy(true);
    try {
      await (providerApi.capabilities as any)[tab].upsert(form);
      setEditing(null);
      await load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'فشل الحفظ');
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    Alert.alert('حذف', 'هل تريد حذف هذا العنصر؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        try { await (providerApi.capabilities as any)[tab].delete(id); await load(); } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
      } },
    ]);
  };

  const renderItem = (it: any) => {
    const fields = FIELDS[tab];
    const titleKey = fields[0].key;
    const secondaryKey = fields[1]?.key;
    const priceField = fields.find((f) => f.key === 'price' || f.key === 'hourly_price');
    return (
      <GlassCard style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle} numberOfLines={1}>{it[titleKey]} {secondaryKey ? <Text style={styles.rowSub}>· {it[secondaryKey]}</Text> : null}</Text>
          <Text style={styles.rowMeta}>{priceField ? `${it[priceField.key] || 0} SAR` : ''}{it.available === false ? '  · غير متاح' : ''}</Text>
        </View>
        <TouchableOpacity onPress={() => setEditing(it)} style={styles.actionIcon}><Edit3 color={Theme.primary} size={16} /></TouchableOpacity>
        <TouchableOpacity onPress={() => remove(it.id)} style={styles.actionIcon}><Trash2 color={Theme.danger} size={16} /></TouchableOpacity>
      </GlassCard>
    );
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>خدماتي</Text>
        <TouchableOpacity onPress={() => setEditing({})} style={[styles.backBtn, { backgroundColor: Theme.primary }]}><Plus color={'#fff'} size={18} /></TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 12, paddingTop: 6 }}>
        <FlatList horizontal showsHorizontalScrollIndicator={false} data={TABS} keyExtractor={(t) => t.key}
          contentContainerStyle={{ gap: 8 }}
          renderItem={({ item }) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity onPress={() => setTab(item.key)} activeOpacity={0.85}
                style={[styles.pill, active && { backgroundColor: item.color, borderColor: item.color }]}>
                <item.icon color={active ? '#fff' : item.color} size={14} />
                <Text style={[styles.pillTxt, active && { color: '#fff' }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          }} />
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View>
      ) : items.length === 0 ? (
        <View style={{ flex: 1, padding: 16, justifyContent: 'center' }}>
          <GlassCard style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ color: Theme.textMuted, fontSize: 13 }}>لا توجد عناصر</Text>
            <Text style={{ color: Theme.textSubtle, fontSize: 11, marginTop: 6, textAlign: 'center' }}>اضغط على + لإضافة أول عنصر في {TABS.find(t => t.key === tab)?.label}</Text>
          </GlassCard>
        </View>
      ) : (
        <FlatList data={items} keyExtractor={(it) => it.id} contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }} renderItem={({ item }) => renderItem(item)} />
      )}

      <EditModal
        open={!!editing}
        title={editing?.id ? 'تعديل عنصر' : 'إضافة عنصر جديد'}
        initialValue={editing}
        fields={FIELDS[tab]}
        onClose={() => setEditing(null)}
        onSave={save}
        loading={busy}
      />
    </ScreenGradient>
  );
}

function EditModal({ open, title, initialValue, fields, onClose, onSave, loading }: any) {
  const [form, setForm] = useState<any>({});
  useEffect(() => { setForm(initialValue || {}); }, [initialValue]);
  const submit = () => {
    for (const f of fields) {
      if (f.required && (form[f.key] === undefined || form[f.key] === '')) {
        Alert.alert('تنبيه', `${f.label} مطلوب`); return;
      }
    }
    const cleaned: any = { ...form };
    fields.forEach((f: any) => { if (f.type === 'number' && cleaned[f.key] !== undefined && cleaned[f.key] !== '') cleaned[f.key] = Number(cleaned[f.key]); });
    onSave(cleaned);
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
        <ScrollView style={styles.modalCard} contentContainerStyle={{ paddingBottom: 20 }}>
          <Text style={styles.modalTitle}>{title}</Text>
          {fields.map((f: any) => (
            <View key={f.key} style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>{f.label}{f.required ? ' *' : ''}</Text>
              {f.type === 'bool' ? (
                <Switch value={form[f.key] !== false} onValueChange={(v) => setForm((s: any) => ({ ...s, [f.key]: v }))} />
              ) : (
                <TextInput
                  value={form[f.key] != null ? String(form[f.key]) : ''}
                  onChangeText={(t) => setForm((s: any) => ({ ...s, [f.key]: t }))}
                  keyboardType={f.type === 'number' ? 'numeric' : 'default'}
                  placeholder={f.placeholder}
                  placeholderTextColor={Theme.textSubtle}
                  style={styles.input}
                  textAlign="right"
                />
              )}
            </View>
          ))}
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
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  pillTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  row: { padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 } as any,
  rowTitle: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  rowSub: { color: Theme.textMuted, fontSize: 11, fontWeight: '600' },
  rowMeta: { color: Theme.textSubtle, fontSize: 11, marginTop: 4 },
  actionIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: Theme.surface, padding: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
  modalTitle: { color: Theme.text, fontSize: 18, fontWeight: '900' },
  fieldLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  modalBtn: { flex: 1, padding: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
