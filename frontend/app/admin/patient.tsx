import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput } from 'react-native';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, User, Phone, MapPin, ShieldCheck, Pill, FlaskConical, Scan, Search } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function PatientProfile() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const [id, setId] = useState(params.id || '');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try { const r: any = await api.adminGovernance.patient(id); setData(r); }
    catch { setData(null); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { if (params.id) load(); }, [params.id, load]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>ملف المريض 360</Text><Text style={styles.sub}>{data?.user?.full_name || 'أدخل رقم المريض'}</Text></View>
      </View>

      <View style={{ padding: 14, flexDirection: 'row', gap: 8 }}>
        <TextInput value={id} onChangeText={setId} placeholder="Patient ID (uuid)" style={[styles.input, { flex: 1 }]} />
        <TouchableOpacity onPress={load} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Search color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : !data || data.error ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}>
            <User color={Theme.textMuted} size={40} />
            <Text style={{ color: Theme.textMuted, marginTop: 10 }}>أدخل رقم المريض الفريد لعرض الملف</Text>
          </GlassCard>
        ) : (
          <>
            <GlassCard style={{ padding: 14, marginBottom: 10 }}>
              <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 15 }}>{data.user.full_name}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 4 }}>✉ {data.user.email || '—'} · ☎ {data.user.phone}</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 4 }}>دور: {data.user.role}</Text>
            </GlassCard>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <Stat icon={Pill} color={Theme.primary} label="طلبات" total={data.summary.total_orders} active={data.summary.active_orders} />
              <Stat icon={FlaskConical} color={Theme.success} label="تحاليل" total={data.summary.total_labs} active={data.summary.active_labs} />
              <Stat icon={Scan} color="#8B5CF6" label="أشعة" total={data.summary.total_rads} active={data.summary.active_rads} />
            </View>

            <GlassCard style={{ padding: 14, marginBottom: 10 }}>
              <Text style={styles.section}>جدول الإنفاق التقديري</Text>
              <Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 22, marginTop: 6 }}>{data.summary.spend_estimate} ر.س</Text>
              <Text style={{ color: Theme.textMuted, fontSize: 11 }}>آخر 365 يوم</Text>
            </GlassCard>

            <GlassCard style={{ padding: 14, marginBottom: 10 }}>
              <Text style={styles.section}>استخدام التأمين</Text>
              <Text style={{ color: Theme.text, fontSize: 12, marginTop: 6 }}>طلبات: {data.insurance_usage.orders_using_insurance} · تحاليل: {data.insurance_usage.labs_using_insurance} · أشعة: {data.insurance_usage.rads_using_insurance}</Text>
              {data.insurance_usage.insurance_providers?.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {data.insurance_usage.insurance_providers.map((ins: string) => (
                    <View key={ins} style={styles.badge}><ShieldCheck color={Theme.accent} size={10} /><Text style={{ color: Theme.accent, fontSize: 10, fontWeight: '900' }}>{ins}</Text></View>
                  ))}
                </View>
              )}
            </GlassCard>

            {[...(data.active?.orders || []).map((x: any) => ({ ...x, _kind: 'order' })), ...(data.active?.labs || []).map((x: any) => ({ ...x, _kind: 'lab' })), ...(data.active?.rads || []).map((x: any) => ({ ...x, _kind: 'rad' }))].length > 0 && (
              <>
                <Text style={styles.section}>الطلبات النشطة</Text>
                {[...(data.active.orders || []), ...(data.active.labs || []), ...(data.active.rads || [])].slice(0, 10).map((x: any) => (
                  <GlassCard key={x.id} style={{ padding: 10, marginBottom: 6 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }} numberOfLines={1}>{x.items?.[0]?.name_ar || x.id?.slice(0, 8)}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{x.state} · {x.total || x.subtotal || 0} ر.س</Text>
                  </GlassCard>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function Stat({ icon: Icon, color, label, total, active }: any) {
  return (
    <GlassCard style={{ flex: 1, padding: 10, alignItems: 'center', minWidth: '30%' }}>
      <Icon color={color} size={18} />
      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 4 }}>{total}</Text>
      <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{label} · نشط: {active}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 13, marginBottom: 4 },
  input: { backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: Theme.text, fontSize: 13, borderWidth: 1, borderColor: Theme.borderSoft },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: Theme.accentSoft },
});
