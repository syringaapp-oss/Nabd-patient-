import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Pill, Heart, Activity, FileText, Bell, RefreshCcw, Calendar, ClipboardList, Plus, FlaskConical, Scan, Stethoscope, AlertCircle, Settings } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

/**
 * Rebuilt patient health hub  fewer clicks, better organization.
 * Quick actions + chronic meds + refill center + adherence + reports + trends.
 */
export default function HealthProfileHub() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useApp();
  const [reminders, setReminders] = useState<any[]>([]);
  const [vitals, setVitals] = useState<any>({});
  const [orders, setOrders] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [rads, setRads] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [r, v, o, l, rd, rp] = await Promise.all([
        api.health.reminders(true).catch(() => []),
        api.health.vitalsLatest().catch(() => ({})),
        api.orders.mine().catch(() => []),
        api.labs.myBookings().catch(() => []),
        api.radiology.myBookings().catch(() => []),
        api.medicalReports.mine({ limit: 10 }).catch(() => []),
      ]);
      setReminders(r as any); setVitals(v); setOrders(o as any); setLabs(l as any); setRads(rd as any); setReports(rp as any);
    } finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const chronics = reminders.filter(r => r.chronic);
  const refillNeeded = reminders.filter(r => r.refill_date && new Date(r.refill_date).getTime() - Date.now() < 7 * 86400000);
  const adherence7d = computeAdherence(reminders, 7);
  const adherence30d = computeAdherence(reminders, 30);
  const activeOrders = orders.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.state));
  const activeLabs = labs.filter(b => !['REPORTED', 'CANCELLED'].includes(b.state));
  const activeRads = rads.filter(b => !['REPORT_PUBLISHED', 'CANCELLED'].includes(b.state));

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>{user?.full_name || 'ملفي الصحي'}</Text><Text style={styles.sub}>هويتك: {user?.id?.slice(0, 8).toUpperCase()}</Text></View>
        <TouchableOpacity onPress={() => router.push('/health/settings' as any)} style={styles.iconBtn}><Settings color={Theme.primary} size={18} /></TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/notifications' as any)} style={styles.iconBtn}><Bell color={Theme.primary} size={18} /></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}>
        {/* QUICK ACTIONS */}
        <Text style={styles.section}>إجراءات سريعة</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <QuickAction icon={<Pill color="#fff" size={20} />} label="دواء جديد" color={Theme.primary} onPress={() => router.push('/health/medications' as any)} />
          <QuickAction icon={<Activity color="#fff" size={20} />} label="قياس جديد" color={Theme.accent} onPress={() => router.push('/health/measurements' as any)} />
          <QuickAction icon={<FileText color="#fff" size={20} />} label="رفع وصفة" color="#8B5CF6" onPress={() => router.push('/pharmacy/ocr-upload' as any)} />
          <QuickAction icon={<FlaskConical color="#fff" size={20} />} label="احجز تحاليل" color={Theme.success} onPress={() => router.push('/labs' as any)} />
          <QuickAction icon={<Scan color="#fff" size={20} />} label="احجز أشعة" color="#06B6D4" onPress={() => router.push('/radiology' as any)} />
          <QuickAction icon={<Stethoscope color="#fff" size={20} />} label="استشارة" color="#F59E0B" onPress={() => router.push('/' as any)} />
        </View>

        {/* ACTIVE FLOWS */}
        {(activeOrders.length + activeLabs.length + activeRads.length) > 0 && (
          <>
            <Text style={styles.section}>طلباتي النشطة</Text>
            {activeOrders.slice(0, 3).map((o: any) => (
              <TouchableOpacity key={o.id} onPress={() => router.push(`/order/${o.id}` as any)}>
                <GlassCard style={{ padding: 12, marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><Pill color={Theme.primary} size={16} /></View>
                    <View style={{ flex: 1 }}><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }}>طلب صيدلية #{String(o.tracking_id || o.id).slice(-6).toUpperCase()}</Text><Text style={{ color: Theme.textMuted, fontSize: 10 }}>{o.state}</Text></View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
            {activeLabs.slice(0, 2).map((b: any) => (
              <TouchableOpacity key={b.id} onPress={() => router.push(`/labs/booking/view/${b.id}` as any)}>
                <GlassCard style={{ padding: 12, marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icBox, { backgroundColor: Theme.successSoft }]}><FlaskConical color={Theme.success} size={16} /></View>
                    <View style={{ flex: 1 }}><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }} numberOfLines={1}>{b.items?.[0]?.name_ar}</Text><Text style={{ color: Theme.textMuted, fontSize: 10 }}>{b.state}</Text></View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
            {activeRads.slice(0, 2).map((b: any) => (
              <TouchableOpacity key={b.id} onPress={() => router.push(`/radiology/booking/view/${b.id}` as any)}>
                <GlassCard style={{ padding: 12, marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icBox, { backgroundColor: '#E0F2FE' }]}><Scan color="#0EA5E9" size={16} /></View>
                    <View style={{ flex: 1 }}><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }} numberOfLines={1}>{b.items?.[0]?.name_ar}</Text><Text style={{ color: Theme.textMuted, fontSize: 10 }}>{b.state}</Text></View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </>
        )}

        {/* CHRONIC MEDICATIONS */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
          <Text style={styles.section}>الأدوية المزمنة ({chronics.length})</Text>
          <TouchableOpacity onPress={() => router.push('/health/medications' as any)} style={styles.addPill}><Plus color={Theme.primary} size={14} /><Text style={styles.addPillTxt}>إضافة</Text></TouchableOpacity>
        </View>
        {chronics.length === 0 ? (
          <GlassCard style={{ padding: 14 }}><Text style={{ color: Theme.textMuted, fontSize: 12 }}>لا توجد أدوية مزمنة مسجلة. أضف أول دواء مزمن.</Text></GlassCard>
        ) : chronics.slice(0, 4).map(c => (
          <TouchableOpacity key={c.id} onPress={() => router.push('/health/medications' as any)}>
            <GlassCard style={{ padding: 12, marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.icBox, { backgroundColor: Theme.primarySoft }]}><Pill color={Theme.primary} size={16} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>{c.medicine_name_ar}</Text>
                  <Text style={{ color: Theme.textMuted, fontSize: 11 }}>{c.dose} • {(c.times || []).join(' • ')}</Text>
                </View>
                {c.pills_remaining > 0 && <Text style={{ color: c.pills_remaining < 5 ? Theme.danger : Theme.success, fontWeight: '900', fontSize: 11 }}>{c.pills_remaining} حبة</Text>}
              </View>
            </GlassCard>
          </TouchableOpacity>
        ))}

        {/* REFILL CENTER */}
        {refillNeeded.length > 0 && (
          <>
            <Text style={styles.section}>مركز التزويد</Text>
            <GlassCard style={{ padding: 14, marginBottom: 6, backgroundColor: Theme.warningSoft || '#FEF3C7' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <RefreshCcw color={Theme.warning || '#F59E0B'} size={18} />
                <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12, flex: 1 }}>{refillNeeded.length} دواء يحتاج إعادة تزويد قريبًا</Text>
                <TouchableOpacity onPress={() => router.push('/pharmacy' as any)} style={[styles.addPill, { backgroundColor: Theme.warning || '#F59E0B' }]}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>اطلب الآن</Text></TouchableOpacity>
              </View>
            </GlassCard>
          </>
        )}

        {/* ADHERENCE TRACKER */}
        <Text style={styles.section}>الالتزام بالأدوية</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
          <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
            <Text style={{ color: Theme.primary, fontSize: 26, fontWeight: '900' }}>{adherence7d}%</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 4 }}>آخر 7 أيام</Text>
          </GlassCard>
          <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
            <Text style={{ color: Theme.accent, fontSize: 26, fontWeight: '900' }}>{adherence30d}%</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, fontWeight: '700', marginTop: 4 }}>آخر 30 يوم</Text>
          </GlassCard>
        </View>

        {/* QUICK VITALS */}
        <Text style={styles.section}>القياسات الأخيرة</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <MiniVital color={Theme.danger} label="الضغط" value={vitals.bp?.value || ''} unit="mmHg" />
          <MiniVital color="#F59E0B" label="السكر" value={vitals.glucose?.value || ''} unit="mg/dL" />
          <MiniVital color={Theme.primary} label="النبض" value={vitals.heart_rate?.value || ''} unit="bpm" />
          <MiniVital color={Theme.accent} label="الوزن" value={vitals.weight?.value || ''} unit="kg" />
        </View>

        {/* REPORTS CENTER */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.section}>تقاريري الطبية ({reports.length})</Text>
          <TouchableOpacity onPress={() => router.push('/health/reports' as any)}><Text style={{ color: Theme.primary, fontWeight: '900', fontSize: 12 }}>الكل ›</Text></TouchableOpacity>
        </View>
        {reports.slice(0, 3).map((r: any) => (
          <TouchableOpacity key={r.id} onPress={() => router.push(`/health/reports/${r.id}` as any)}>
            <GlassCard style={{ padding: 12, marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.icBox, { backgroundColor: Theme.accentSoft }]}><ClipboardList color={Theme.accent} size={16} /></View>
                <View style={{ flex: 1 }}><Text style={{ color: Theme.text, fontWeight: '900', fontSize: 12 }}>{r.title || 'تقرير طبي'}</Text><Text style={{ color: Theme.textMuted, fontSize: 10 }}>{new Date(r.createdAt).toLocaleDateString('ar-SA')}</Text></View>
              </View>
            </GlassCard>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ScreenGradient>
  );
}

function QuickAction({ icon, label, color, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.quickBtn, { backgroundColor: color }]}>
      {icon}
      <Text style={styles.quickTxt}>{label}</Text>
    </TouchableOpacity>
  );
}
function MiniVital({ color, label, value, unit }: any) {
  return (
    <View style={[styles.miniVital, { borderTopColor: color }]}>
      <Text style={{ color: Theme.textMuted, fontSize: 10, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: value ? color : Theme.textMuted, fontWeight: '900', fontSize: 16, marginTop: 4 }} numberOfLines={1}>{value || '—'}</Text>
      <Text style={{ color: Theme.textMuted, fontSize: 9 }}>{unit}</Text>
    </View>
  );
}

function computeAdherence(reminders: any[], days: number): number {
  const cutoff = Date.now() - days * 86400000;
  let taken = 0, total = 0;
  for (const r of reminders) {
    for (const log of (r.log || [])) {
      if (new Date(log.at).getTime() < cutoff) continue;
      total++;
      if (log.status === 'taken') taken++;
    }
  }
  if (total === 0) return 0;
  return Math.round((taken / total) * 100);
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '900', fontSize: 14, marginBottom: 8, marginTop: 6 },
  quickBtn: { width: '31.5%', aspectRatio: 1.1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 4 },
  quickTxt: { color: '#fff', fontWeight: '900', fontSize: 11, textAlign: 'center' },
  miniVital: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: '#fff', borderTopWidth: 3, alignItems: 'center', borderColor: Theme.borderSoft },
  addPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.primarySoft },
  addPillTxt: { color: Theme.primary, fontSize: 11, fontWeight: '900' },
  icBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
