import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Droplet, Heart, Weight, FileText, Pill, FlaskConical, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

export default function MyHealthTab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [rxList, setRxList] = useState<any[]>([]);
  const [labBookings, setLabBookings] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [o, r, l] = await Promise.all([
        api.orders.mine().catch(() => []),
        api.prescriptions.mine().catch(() => []),
        api.labs.myBookings().catch(() => []),
      ]);
      setOrders(o || []); setRxList(r || []); setLabBookings(l || []);
    } finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}>
        <Text style={styles.title}>صحتي</Text>
        <Text style={styles.sub}>{user?.full_name || ''}</Text>

        {/* VITALS */}
        <SectionTitle title={t('health.vitals.title')} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <VitalCard color={Theme.danger} icon={<Heart color={Theme.danger} size={20} />} label={t('health.vitals.bp')} value="120/80" unit="mmHg" />
          <VitalCard color={'#F59E0B'} icon={<Droplet color={'#F59E0B'} size={20} />} label={t('health.vitals.glucose')} value="95" unit="mg/dL" />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <VitalCard color={Theme.primary} icon={<Activity color={Theme.primary} size={20} />} label={t('health.vitals.hr')} value="72" unit="bpm" />
          <VitalCard color={Theme.accent} icon={<Weight color={Theme.accent} size={20} />} label={t('health.vitals.weight')} value="68" unit="kg" />
        </View>
        <TouchableOpacity style={styles.addReading}><Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 12 }}>{t('health.vitals.add')}</Text></TouchableOpacity>

        {/* PRESCRIPTIONS ARCHIVE */}
        <SectionTitle title={t('health.section.rx_archive')} />
        {rxList.length === 0 ? (
          <TouchableOpacity onPress={() => router.push('/pharmacy/upload' as any)}>
            <GlassCard style={{ padding: 16 }}>
              <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.icBox, { backgroundColor: Theme.accentSoft }]}><FileText color={Theme.accent} size={20} /></View>
                <Text style={{ color: Theme.text, fontSize: 13, flex: 1 }}>لا توجد وصفات بعد - ارفع وصفتك الأولى</Text>
                <Chevron />
              </View>
            </GlassCard>
          </TouchableOpacity>
        ) : (
          <View style={{ gap: 8 }}>
            {rxList.slice(0, 4).map((r) => (
              <TouchableOpacity key={r.id} activeOpacity={0.85}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.icBox}><FileText color={Theme.accent} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>وصفة #{String(r.id).slice(0, 6)} • {r.items?.length || 0} عنصر</Text>
                      <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{r.state} • {new Date(r.createdAt || Date.now()).toLocaleDateString('ar-SA')}</Text>
                    </View>
                    <Chevron />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* LAB REPORTS */}
        {labBookings.length > 0 && (
          <>
            <SectionTitle title={t('health.section.reports')} />
            <View style={{ gap: 8 }}>
              {labBookings.slice(0, 4).map((b) => (
                <TouchableOpacity key={b.id} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><FlaskConical color={Theme.primary} size={18} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>{b.items?.[0]?.name_ar} {(b.items?.length || 0) > 1 ? `+${b.items.length - 1}` : ''}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(b.scheduled_at).toLocaleDateString('ar-SA')} • {b.state}</Text>
                      </View>
                      <Chevron />
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* CURRENT MEDICATIONS (from active orders) */}
        {orders.filter((o) => !['CANCELLED', 'DELIVERED'].includes(o.state)).length > 0 && (
          <>
            <SectionTitle title={t('health.section.meds')} />
            <View style={{ gap: 8 }}>
              {orders.filter((o) => !['CANCELLED', 'DELIVERED'].includes(o.state)).slice(0, 3).map((o) => (
                <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)} activeOpacity={0.85}>
                  <GlassCard style={{ padding: 14 }}>
                    <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.icBox, { backgroundColor: Theme.successSoft }]}><Pill color={Theme.success} size={18} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 13 }}>{(o.items || []).map((i: any) => i.name_ar).slice(0, 2).join(' • ')}{(o.items || []).length > 2 ? ` +${o.items.length - 2}` : ''}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>{o.state}</Text>
                      </View>
                      <Chevron />
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.section}>{title}</Text>;
}

function VitalCard({ color, icon, label, value, unit }: { color: string; icon: React.ReactNode; label: string; value: string; unit: string }) {
  return (
    <View style={[styles.vital, { borderTopColor: color }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{icon}<Text style={styles.vitalLabel}>{label}</Text></View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 8 }}><Text style={[styles.vitalValue, { color }]}>{value}</Text><Text style={styles.vitalUnit}>{unit}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 26, paddingHorizontal: 2 },
  sub: { color: Theme.textMuted, fontSize: 13, paddingHorizontal: 2, marginTop: 4 },
  section: { color: Theme.text, fontWeight: '900', fontSize: 16, marginTop: 22, marginBottom: 10 },
  vital: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: '#fff', borderTopWidth: 3, borderColor: Theme.borderSoft },
  vitalLabel: { color: Theme.textMuted, fontSize: 11, fontWeight: '600' },
  vitalValue: { fontWeight: '900', fontSize: 22 },
  vitalUnit: { color: Theme.textMuted, fontSize: 11 },
  addReading: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: Theme.primarySoft, borderStyle: 'dashed', borderWidth: 1, borderColor: Theme.primary },
  icBox: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
