import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, CheckCircle2, FileText, Banknote, MapPin, Phone, Building2 } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { providerApi, PROVIDER_TYPES, DOC_LABELS_AR } from '@/src/api/provider';
import { useProvider } from '@/src/contexts/ProviderContext';

export default function Review() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { account, refresh } = useProvider();
  const [profile, setProfile] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [bank, setBank] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  // Minimal profile editor (required by backend submit: display_name_ar, address.city, at least 1 phone, geo.lat)
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [phone, setPhone] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [p, k, b]: any[] = await Promise.all([providerApi.profile.get(), providerApi.kyc.list(), providerApi.bank.get().catch(() => null)]);
      setProfile(p); setDocs(k?.documents || []); setBank(b);
      setDisplayName(p?.display_name_ar || '');
      setCity(p?.address?.city || ''); setDistrict(p?.address?.district || '');
      setPhone(p?.phones?.[0]?.number || '');
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const providerMeta = PROVIDER_TYPES.find((p) => p.key === (profile?.provider_type || account?.provider_type));

  const submitAll = async () => {
    if (!displayName.trim()) { Alert.alert('تنبيه', 'أدخل اسم المنشأة بالعربية'); return; }
    if (!city.trim()) { Alert.alert('تنبيه', 'أدخل المدينة'); return; }
    if (!phone.trim()) { Alert.alert('تنبيه', 'أضف رقم هاتف'); return; }
    setSubmitting(true);
    try {
      // 1) update profile
      await providerApi.profile.update({ display_name_ar: displayName.trim(), address: { city: city.trim(), district: district.trim() }, geo: { lat: 24.7136, lng: 46.6753, formatted_address: city.trim() } });
      // 2) add phone if not present
      if (!profile?.phones?.length) await providerApi.profile.addPhone({ type: 'mobile', number: phone.trim(), is_primary: true });
      // 3) submit for review
      const res: any = await providerApi.onboarding.submit();
      await refresh();
      Alert.alert('تم إرسال طلبك', 'سيتم مراجعة الحساب خلال 24-48 ساعة', [{ text: 'حسناً', onPress: () => router.replace('/(provider)/pending' as any) }]);
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setSubmitting(false); }
  };

  if (loading) return <ScreenGradient><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} /></View></ScreenGradient>;

  return (
    <ScreenGradient>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
          <Text style={styles.topTitle}>المراجعة والإرسال</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 130 }} keyboardShouldPersistTaps="handled">
          <GlassCard style={{ padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.step, { backgroundColor: Theme.primary }]}><Text style={styles.stepN}>3</Text></View>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>خطوة 3 من 3: المراجعة والإرسال</Text>
          </GlassCard>

          {/* Provider Type */}
          <Text style={styles.section}>نوع الخدمة</Text>
          <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Building2 color={Theme.primary} size={20} /><Text style={{ color: Theme.text, fontWeight: '900' }}>{providerMeta?.name_ar}</Text></GlassCard>

          {/* Profile inputs (small) */}
          <Text style={styles.section}>بيانات المنشأة</Text>
          <GlassCard style={{ padding: 8 }}>
            <TextInput value={displayName} onChangeText={setDisplayName} placeholder="اسم المنشأة (عربي)" placeholderTextColor={Theme.textSubtle} style={styles.input} />
            <View style={{ height: 1, backgroundColor: Theme.borderSoft }} />
            <View style={{ flexDirection: 'row' }}>
              <TextInput value={city} onChangeText={setCity} placeholder="المدينة" placeholderTextColor={Theme.textSubtle} style={[styles.input, { flex: 1 }]} />
              <View style={{ width: 1, backgroundColor: Theme.borderSoft }} />
              <TextInput value={district} onChangeText={setDistrict} placeholder="الحي" placeholderTextColor={Theme.textSubtle} style={[styles.input, { flex: 1 }]} />
            </View>
            <View style={{ height: 1, backgroundColor: Theme.borderSoft }} />
            <TextInput value={phone} onChangeText={setPhone} placeholder="رقم الجوال" placeholderTextColor={Theme.textSubtle} keyboardType="phone-pad" style={styles.input} />
          </GlassCard>

          {/* Docs */}
          <Text style={styles.section}>الوثائق ({docs.length})</Text>
          <GlassCard style={{ padding: 12 }}>
            {docs.length === 0 ? <Text style={{ color: Theme.textMuted, fontSize: 12 }}>لا توجد وثائق</Text> : docs.map((d: any) => (
              <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                <CheckCircle2 color={Theme.success} size={16} />
                <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 12, flex: 1 }}>{DOC_LABELS_AR[d.doc_type] || d.doc_type}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{d.review_status}</Text>
              </View>
            ))}
          </GlassCard>

          {/* Bank */}
          <Text style={styles.section}>الحساب البنكي</Text>
          <GlassCard style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Banknote color={Theme.primary} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{bank?.bank_name || '-'}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{bank?.iban || '-'} • {bank?.holder_name || '-'}</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(provider)/onboarding/bank' as any)}><Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 11 }}>تعديل</Text></TouchableOpacity>
          </GlassCard>
        </ScrollView>
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
          <PrimaryButton title={submitting ? 'جارٍ الإرسال...' : 'إرسال للمراجعة'} onPress={submitAll} disabled={submitting} />
          <Text style={{ color: Theme.textMuted, textAlign: 'center', fontSize: 11, marginTop: 6 }}>سيتم تدقيق البيانات بواسطة فريق نبض</Text>
        </View>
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
  section: { color: Theme.text, fontWeight: '900', fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { color: Theme.text, fontSize: 13, paddingVertical: 12, paddingHorizontal: 12, textAlign: 'right' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(255,255,255,0.98)', borderTopWidth: 1, borderColor: Theme.borderSoft },
});
