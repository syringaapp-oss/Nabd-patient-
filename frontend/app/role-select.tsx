import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { User, Stethoscope, ShieldCheck } from 'lucide-react-native';

export default function RoleSelect() {
  const router = useRouter();
  const Card = ({ icon, title, sub, color, onPress }: any) => (
    <TouchableOpacity onPress={onPress} style={[s.card, { borderColor: color }]} activeOpacity={0.85}>
      <View style={[s.icon, { backgroundColor: color + '22' }]}>{icon}</View>
      <Text style={s.cardTitle}>{title}</Text>
      <Text style={s.cardSub}>{sub}</Text>
    </TouchableOpacity>
  );
  return (
    <SafeAreaView style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 16 }}>
        <Text style={s.h1}>تابع كـ</Text>
        <Text style={s.h2}>Continue as</Text>
        <Card icon={<User color="#0ea5e9" size={28} />} title="مريض / Patient" sub="حجز خدمات طبية وأدوية" color="#0ea5e9" onPress={() => router.replace('/auth/login' as any)} />
        <Card icon={<Stethoscope color="#10b981" size={28} />} title="مزوّد خدمة / Provider" sub="صيدليّة / مختبر / أشعة / طبيب" color="#10b981" onPress={() => router.replace('/(provider)/portal/login?role=provider' as any)} />
        <Card icon={<ShieldCheck color="#8b5cf6" size={28} />} title="إدارة / Admin" sub="لوحة تحكّم العمليات" color="#8b5cf6" onPress={() => router.replace('/admin/login' as any)} />
      </View>
      <Text style={s.footer}>هذا فقط للفصل بين أوضاع المعاينة</Text>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  h1: { fontSize: 28, fontWeight: '900', color: '#0f172a', textAlign: 'center' },
  h2: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 16 },
  card: { padding: 18, backgroundColor: '#fff', borderRadius: 16, borderWidth: 2, alignItems: 'center', gap: 8 },
  icon: { width: 60, height: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  cardSub: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  footer: { fontSize: 11, color: '#94a3b8', textAlign: 'center', padding: 12 },
});
