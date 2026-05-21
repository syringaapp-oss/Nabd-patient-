/**
 * Provider — Insurance Configuration.
 * Lets the provider toggle 'accepts_insurance' and pick accepted insurance providers.
 * Persists via api.providerProfile.update({ accepts_insurance, accepted_insurance }).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Shield, Check, Save } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

const INSURANCE_PROVIDERS = [
  { id: 'bupa', label_ar: 'بوبا العربية' },
  { id: 'tawuniya', label_ar: 'التعاونية' },
  { id: 'medgulf', label_ar: 'ميدغلف' },
  { id: 'malath', label_ar: 'ملاذ' },
  { id: 'walaa', label_ar: 'ولاء' },
  { id: 'gulf_union', label_ar: 'الاتحاد الخليجية' },
  { id: 'salama', label_ar: 'سلامة' },
  { id: 'allianz', label_ar: 'أليانز' },
  { id: 'axa', label_ar: 'أكسا' },
  { id: 'arabian_shield', label_ar: 'الدرع العربي' },
  { id: 'wataniya', label_ar: 'الوطنية' },
  { id: 'saico', label_ar: 'سايكو' },
];

export default function InsuranceConfig() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [accepts, setAccepts] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const p: any = await api.providerProfile.me().catch(() => null);
      if (p) { setAccepts(!!p.accepts_insurance); setSelected(Array.isArray(p.accepted_insurance) ? p.accepted_insurance : []); }
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = (id: string) => setSelected((p) => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const save = async () => {
    setSaving(true);
    try {
      await api.providerProfile.update({ accepts_insurance: accepts, accepted_insurance: selected });
      Alert.alert('تم الحفظ', 'تم تحديث إعدادات التأمين بنجاح.');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSaving(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>إعدادات التأمين</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 100 }}>
        <GlassCard style={s.headCard}>
          <View style={s.headIc}><Shield color={Theme.primary} size={28} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.headTitle}>قبول التأمين</Text>
            <Text style={s.headSub}>اضبط ما إذا كانت منشأتك تقبل تأميناً صحياً، ثم حدد الشركات.</Text>
          </View>
          <Switch value={accepts} onValueChange={setAccepts} trackColor={{ true: Theme.primary, false: Theme.borderSoft }} thumbColor="#fff" />
        </GlassCard>
        {accepts && (<>
          <Text style={s.sectionTitle}>شركات التأمين المقبولة ({selected.length})</Text>
          {INSURANCE_PROVIDERS.map((p) => {
            const on = selected.includes(p.id);
            return (
              <TouchableOpacity key={p.id} onPress={() => toggle(p.id)} activeOpacity={0.85}>
                <GlassCard style={[s.row, on && { borderColor: Theme.primary, borderWidth: 1.5 }]}>
                  <View style={[s.checkbox, on && { backgroundColor: Theme.primary, borderColor: Theme.primary }]}>
                    {on && <Check color="#fff" size={14} />}
                  </View>
                  <Text style={[s.rowTxt, on && { color: Theme.primary, fontWeight: '900' }]}>{p.label_ar}</Text>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </>)}
      </ScrollView>
      <View style={[s.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity onPress={save} disabled={saving} style={s.saveBtn}>
          {saving ? <ActivityIndicator color="#fff" /> : (<><Save color="#fff" size={16} /><Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>حفظ الإعدادات</Text></>)}
        </TouchableOpacity>
      </View>
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  headCard: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headIc: { width: 50, height: 50, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  headTitle: { color: Theme.text, fontWeight: '900', fontSize: 14 },
  headSub: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  sectionTitle: { color: Theme.text, fontWeight: '900', fontSize: 14, marginTop: 16, marginBottom: 8 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: Theme.borderSoft, alignItems: 'center', justifyContent: 'center' },
  rowTxt: { color: Theme.text, fontSize: 13, flex: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: Theme.surface, borderTopWidth: 1, borderTopColor: Theme.borderSoft },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, backgroundColor: Theme.primary },
});
