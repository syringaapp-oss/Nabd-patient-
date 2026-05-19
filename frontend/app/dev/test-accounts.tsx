import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Copy, ExternalLink, ChevronLeft } from 'lucide-react-native';

/**
 * Dev-only quick reference of seeded test accounts.
 * Visible at /dev/test-accounts. Hidden in __DEV__ check.
 */
const ACCOUNTS = {
  patient: [
    { label: 'مريض تجريبي', phone: '+966509999999', password: 'Test@123' },
  ],
  provider: [
    { label: 'صيدلية النهدي', phone: '+966555000001', password: 'Pharm@123', type: 'pharmacy' },
    { label: 'صيدلية الدواء', phone: '+966555000002', password: 'Pharm@123', type: 'pharmacy' },
    { label: 'سائق توصيل', phone: '+966577000001', password: 'Driver@123', type: 'delivery' },
    { label: 'مزوّد معتمد', email: 'approved-provider+1779093159@test.com', password: 'Pharm@123456', type: 'lab/radiology/doctor' },
  ],
  admin: [
    { label: 'Nabd Admin', phone: '+966500000000', password: 'Admin@123' },
  ],
};

export default function TestAccounts() {
  const router = useRouter();
  if (!__DEV__) {
    return (
      <SafeAreaView style={s.root}><View style={s.center}><Text style={s.h1}>غير متاح في وضع الإنتاج</Text></View></SafeAreaView>
    );
  }
  const copy = async (txt: string) => {
    try {
      if (Platform.OS === 'web') (globalThis as any).navigator?.clipboard?.writeText(txt);
      else require('expo-clipboard').setStringAsync(txt);
      Alert.alert('تم النسخ', txt);
    } catch {}
  };
  const Section = ({ title, items, route }: any) => (
    <View style={s.section}>
      <Text style={s.sTitle}>{title}</Text>
      {items.map((it: any, idx: number) => (
        <View key={idx} style={s.acc}>
          <Text style={s.accLabel}>{it.label}</Text>
          {!!it.type && <Text style={s.type}>{it.type}</Text>}
          {!!it.phone && <Row k="Phone" v={it.phone} onCopy={() => copy(it.phone)} />}
          {!!it.email && <Row k="Email" v={it.email} onCopy={() => copy(it.email)} />}
          <Row k="Password" v={it.password} onCopy={() => copy(it.password)} />
          <TouchableOpacity onPress={() => router.push(route as any)} style={s.go}>
            <ExternalLink color="#fff" size={13} />
            <Text style={s.goText}>فتح صفحة الدخول</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
  const Row = ({ k, v, onCopy }: any) => (
    <View style={s.row}>
      <Text style={s.k}>{k}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={s.v} selectable>{v}</Text>
        <TouchableOpacity onPress={onCopy} hitSlop={8}><Copy color="#0ea5e9" size={14} /></TouchableOpacity>
      </View>
    </View>
  );
  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.back}><ChevronLeft color="#0f172a" size={22} /></TouchableOpacity>
        <Text style={s.h1}>حسابات اختبار (DEV)</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        <Section title="👤 مريض / Patient" items={ACCOUNTS.patient} route="/auth/login" />
        <Section title="🏥 مزوّدون / Providers" items={ACCOUNTS.provider} route="/(provider)/portal/login" />
        <Section title="🛠 إدارة / Admin" items={ACCOUNTS.admin} route="/admin/login" />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  back: { padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  h1: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  section: { backgroundColor: '#fff', padding: 12, borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  sTitle: { fontSize: 14, fontWeight: '900', color: '#0f172a', marginBottom: 10 },
  acc: { padding: 10, marginBottom: 8, backgroundColor: '#f1f5f9', borderRadius: 10, gap: 4 },
  accLabel: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  type: { fontSize: 11, color: '#64748b' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  k: { fontSize: 12, color: '#64748b' },
  v: { fontSize: 12, color: '#0f172a', fontWeight: '600' },
  go: { flexDirection: 'row', gap: 6, alignSelf: 'flex-start', backgroundColor: '#0ea5e9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginTop: 6 },
  goText: { color: '#fff', fontWeight: '700', fontSize: 11 },
});
