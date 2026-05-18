import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, KeyboardAvoidingView, Platform, RefreshControl, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Plus, LifeBuoy, MessageCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';

const CATEGORIES = [
  { k: 'GENERAL', l: 'عام' },
  { k: 'ORDER_ISSUE', l: 'مشكلة في طلب' },
  { k: 'PAYMENT', l: 'دفع' },
  { k: 'TECHNICAL', l: 'تقني' },
  { k: 'COMPLAINT', l: 'شكوى' },
  { k: 'SUGGESTION', l: 'اقتراح' },
];

export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ new?: string; category?: string }>();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(params.new === '1');
  const [category, setCategory] = useState(params.category || 'GENERAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setList(await api.support.mine() || []); } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!subject.trim()) { Alert.alert('أدخل عنوان'); return; }
    if (!message.trim()) { Alert.alert('أدخل الرسالة'); return; }
    setSaving(true);
    try {
      await api.support.create({ subject, message, category });
      Alert.alert('تم إرسال طلبك', 'سيتم التواصل معك قريباً');
      setShowForm(false); setSubject(''); setMessage('');
      load();
    } catch (e: any) { Alert.alert(t('common.error'), e?.message || ''); }
    finally { setSaving(false); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>الدعم والتواصل</Text>
        <TouchableOpacity onPress={() => setShowForm(!showForm)} style={[styles.iconBtn, { backgroundColor: Theme.primarySoft }]}><Plus color={Theme.primary} size={18} /></TouchableOpacity>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {showForm && (
            <GlassCard style={{ padding: 16, marginTop: 6 }}>
              <Text style={styles.formTitle}>طلب دعم جديد</Text>
              <Text style={styles.lbl}>التصنيف</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity key={c.k} onPress={() => setCategory(c.k)} style={[styles.chip, category === c.k && styles.chipActive]}>
                    <Text style={[styles.chipTxt, category === c.k && { color: Theme.primary }]}>{c.l}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={styles.lbl}>العنوان</Text>
              <TextInput value={subject} onChangeText={setSubject} placeholder="عنوان المشكلة" placeholderTextColor={Theme.textSubtle} style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} />
              <Text style={styles.lbl}>الرسالة</Text>
              <TextInput value={message} onChangeText={setMessage} placeholder="وصف المشكلة بالتفصيل" placeholderTextColor={Theme.textSubtle} multiline style={[styles.input, { minHeight: 100, textAlign: isRTL() ? 'right' : 'left' }]} />
              <PrimaryButton title={saving ? '...' : 'إرسال الطلب'} onPress={submit} disabled={saving} />
            </GlassCard>
          )}

          <Text style={styles.section}>طلباتي السابقة</Text>
          {loading ? <ActivityIndicator color={Theme.primary} /> : list.length === 0 ? (
            <GlassCard style={{ padding: 24 }}>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <LifeBuoy color={Theme.textMuted} size={36} />
                <Text style={{ color: Theme.textMuted, textAlign: 'center' }}>لا توجد طلبات سابقة</Text>
              </View>
            </GlassCard>
          ) : (
            <View style={{ gap: 8 }}>
              {list.map((r) => (
                <GlassCard key={r.id} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.tIc}><MessageCircle color={Theme.primary} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{r.subject}</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{r.tracking_id} • {r.status}</Text>
                    </View>
                  </View>
                  <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 8 }} numberOfLines={3}>{r.message}</Text>
                </GlassCard>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  formTitle: { color: Theme.text, fontWeight: '900', fontSize: 15, marginBottom: 10 },
  lbl: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  input: { color: Theme.text, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: Theme.bgSoft, marginBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 20, marginBottom: 10 },
  tIc: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
