import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, AlertTriangle, Send } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';

export default function ShortageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sku, setSku] = useState('');
  const [name_ar, setNameAr] = useState('');
  const [generic_name, setGeneric] = useState('');
  const [dosage, setDosage] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<any[]>([]);

  const load = useCallback(async () => { try { setList(await pharmacyApi.shortage.list()); } catch { setList([]); } }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!name_ar.trim() && !sku.trim() && !generic_name.trim()) { Alert.alert('تنبيه', 'أدخل الاسم أو SKU أو المادة الفعالة'); return; }
    setBusy(true);
    try {
      await pharmacyApi.shortage.report({ sku: sku.trim() || undefined, name_ar: name_ar.trim() || undefined, generic_name: generic_name.trim() || undefined, dosage: dosage.trim() || undefined, reason: reason.trim() || undefined });
      Alert.alert('تم الإبلاغ', 'تم إرسال البلاغ للمراجعة');
      setSku(''); setNameAr(''); setGeneric(''); setDosage(''); setReason('');
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || 'فشل'); }
    finally { setBusy(false); }
  };

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
          <Text style={styles.title}>تقرير نقص دوائي</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}>
          <GlassCard style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AlertTriangle color={Theme.warning} size={22} />
              <Text style={styles.heroSub}>أبلغ عن أدوية غير متوفرة في السوق. سوف تتم مراجعتها من الإدارة.</Text>
            </View>
          </GlassCard>

          <Text style={styles.label}>SKU</Text>
          <TextInput value={sku} onChangeText={setSku} placeholder="PAN-EXT-500" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="left" autoCapitalize="characters" />
          <Text style={styles.label}>الاسم بالعربي</Text>
          <TextInput value={name_ar} onChangeText={setNameAr} placeholder="بانادول إكسترا" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="right" />
          <Text style={styles.label}>المادة الفعالة</Text>
          <TextInput value={generic_name} onChangeText={setGeneric} placeholder="Paracetamol" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="left" />
          <Text style={styles.label}>التركيز</Text>
          <TextInput value={dosage} onChangeText={setDosage} placeholder="500mg" placeholderTextColor={Theme.textSubtle} style={styles.input} textAlign="center" />
          <Text style={styles.label}>السبب</Text>
          <TextInput value={reason} onChangeText={setReason} placeholder="غير متوفر في الموردين..." placeholderTextColor={Theme.textSubtle} style={[styles.input, { height: 80 }]} textAlign="right" multiline />

          <TouchableOpacity onPress={submit} disabled={busy} style={[styles.cta, busy && { opacity: 0.5 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : <><Send color="#fff" size={16} /><Text style={styles.ctaTxt}>إرسال البلاغ</Text></>}
          </TouchableOpacity>

          {list.length > 0 && (
            <>
              <Text style={styles.section}>بلاغاتك السابقة</Text>
              {list.map((f: any) => (
                <GlassCard key={f.id} style={{ padding: 12, marginTop: 8 } as any}>
                  <Text style={styles.itemName}>{f.name_ar || f.sku || f.generic_name}</Text>
                  <Text style={styles.itemMeta}>{f.dosage ? `${f.dosage} · ` : ''}{f.reason || ''}</Text>
                  <View style={[styles.pill, { backgroundColor: f.status === 'approved' ? Theme.successSoft : f.status === 'rejected' ? Theme.dangerSoft : Theme.warningSoft, alignSelf: 'flex-start', marginTop: 6 }]}>
                    <Text style={[styles.pillTxt, { color: f.status === 'approved' ? Theme.success : f.status === 'rejected' ? Theme.danger : Theme.warning }]}>
                      {f.status === 'approved' ? 'معتمد' : f.status === 'rejected' ? 'مرفوض' : f.status === 'resolved' ? 'محلول' : 'بانتظار الموافقة'}
                    </Text>
                  </View>
                </GlassCard>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  heroSub: { color: Theme.textMuted, fontSize: 11, flex: 1, lineHeight: 17 },
  label: { color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: Theme.bgSoft, borderRadius: 12, padding: 12, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12, borderRadius: 12, backgroundColor: Theme.warning, marginTop: 16 },
  ctaTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 24, marginBottom: 4 },
  itemName: { color: Theme.text, fontSize: 13, fontWeight: '900' },
  itemMeta: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillTxt: { fontSize: 10, fontWeight: '900' },
});
