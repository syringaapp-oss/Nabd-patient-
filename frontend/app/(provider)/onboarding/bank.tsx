import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Modal, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, ChevronDown, Banknote, User } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';

export default function BankSetup() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [banks, setBanks] = useState<any[]>([]);
  const [bankCode, setBankCode] = useState('');
  const [holder, setHolder] = useState('');
  const [iban, setIban] = useState('SA');
  const [vat, setVat] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { (async () => {
    try {
      const [bs, existing]: any[] = await Promise.all([providerApi.bank.list(), providerApi.bank.get().catch(() => null)]);
      setBanks(bs || []);
      if (existing) { setBankCode(existing.bank_code); setHolder(existing.holder_name); setIban(existing.iban); setVat(existing.vat_number || ''); }
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  })(); }, []);

  const ibanClean = iban.replace(/\s+/g, '').toUpperCase();
  const ibanValid = /^SA\d{22}$/.test(ibanClean);
  const valid = bankCode && holder.trim().length >= 3 && ibanValid;

  const submit = async () => {
    if (!valid) { Alert.alert('تحقق من البيانات'); return; }
    setSaving(true);
    try { await providerApi.bank.upsert({ bank_code: bankCode, holder_name: holder.trim(), iban: ibanClean, vat_number: vat.trim() || undefined }); router.push('/(provider)/onboarding/review' as any); }
    catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSaving(false); }
  };

  const bankName = banks.find((b) => b.code === bankCode)?.name_ar || 'اختر البنك';

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>الحساب البنكي</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
          <GlassCard style={{ padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.step, { backgroundColor: Theme.primary }]}><Text style={styles.stepN}>2</Text></View>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>خطوة 2 من 3: الحساب البنكي</Text>
          </GlassCard>
          {loading ? <ActivityIndicator color={Theme.primary} /> : (<>
            <Text style={styles.lbl}>البنك</Text>
            <TouchableOpacity activeOpacity={0.85} onPress={() => setPickerOpen(true)}>
              <GlassCard style={styles.fieldBox}>
                <Banknote color={Theme.textMuted} size={16} />
                <Text style={[styles.input, { color: bankCode ? Theme.text : Theme.textSubtle }]}>{bankName}</Text>
                <ChevronDown color={Theme.textMuted} size={16} />
              </GlassCard>
            </TouchableOpacity>
            <Text style={styles.lbl}>اسم صاحب الحساب</Text>
            <GlassCard style={styles.fieldBox}>
              <User color={Theme.textMuted} size={16} />
              <TextInput value={holder} onChangeText={setHolder} placeholder="الاسم كما في خطاب البنك" placeholderTextColor={Theme.textSubtle} style={styles.input} />
            </GlassCard>
            <Text style={styles.lbl}>IBAN</Text>
            <GlassCard style={styles.fieldBox}>
              <TextInput value={iban} onChangeText={(v) => setIban(v.toUpperCase())} placeholder="SAـ ثم 22 رقماً" placeholderTextColor={Theme.textSubtle} autoCapitalize="characters" maxLength={24} style={[styles.input, { letterSpacing: 1 }]} />
            </GlassCard>
            {!ibanValid && iban.length > 2 && <Text style={styles.errTxt}>يجب أن يبدأ بـ SA ويتبعه 22 رقماً</Text>}
            <Text style={styles.lbl}>الرقم الضريبي (اختياري)</Text>
            <GlassCard style={styles.fieldBox}>
              <TextInput value={vat} onChangeText={setVat} placeholder="اختياري" placeholderTextColor={Theme.textSubtle} style={styles.input} keyboardType="number-pad" />
            </GlassCard>
          </>)}
        </ScrollView>
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
          <PrimaryButton title={saving ? 'جارٍ الحفظ...' : 'التالي — المراجعة'} onPress={submit} disabled={!valid || saving} />
        </View>
        <Modal visible={pickerOpen} animationType="slide" transparent onRequestClose={() => setPickerOpen(false)}>
          <View style={styles.modalWrap}>
            <View style={[styles.modalCard, { paddingBottom: insets.bottom + 12 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16 }}>اختر البنك</Text><TouchableOpacity onPress={() => setPickerOpen(false)}><X color={Theme.text} size={20} /></TouchableOpacity></View>
              <FlatList data={banks} keyExtractor={(b) => b.code} renderItem={({ item }) => (
                <TouchableOpacity onPress={() => { setBankCode(item.code); setPickerOpen(false); }} style={[styles.bankRow, bankCode === item.code && { backgroundColor: Theme.primarySoft }]}>
                  <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 13 }}>{item.name_ar}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{item.name_en}</Text>
                </TouchableOpacity>
              )} />
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  step: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepN: { color: '#fff', fontWeight: '900', fontSize: 13 },
  lbl: { color: Theme.text, fontWeight: '900', fontSize: 12, marginTop: 12, marginBottom: 6 },
  fieldBox: { padding: 4, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, color: Theme.text, fontSize: 13, paddingVertical: 12, textAlign: 'right' },
  errTxt: { color: Theme.danger, fontSize: 11, marginTop: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 14, maxHeight: '70%' },
  bankRow: { padding: 12, borderRadius: 10, marginBottom: 6 },
});
