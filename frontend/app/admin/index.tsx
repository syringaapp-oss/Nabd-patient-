import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Radio, Package, Truck, CheckCircle2, AlertTriangle, Activity, FileSearch, Heart, ListTree, LogOut, FlaskConical, Pill, Shield, DollarSign, RotateCcw } from 'lucide-react-native';import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { pharmacyApi } from '@/src/api/pharmacy';
import { useApp } from '@/src/contexts/AppContext';

/**
 * Admin Operations Overview — derives all stats from the unified system_events stream.
 * Polls every 8s.
 */
export default function AdminOverview() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { logout } = useApp();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await pharmacyApi.admin.events({ since_minutes: 1440, limit: 1000 });
      setEvents(Array.isArray(data) ? data : []);
    } catch { setEvents([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  const stats = useMemo(() => deriveStats(events), [events]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <Text style={styles.title}>لوحة تحكم الإدارة</Text>
        <TouchableOpacity onPress={logout} style={styles.iconBtn}><LogOut color={Theme.danger} size={16} /></TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
      >
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
          <>
            <View style={styles.statGrid}>
              <StatCard icon={Radio} color={Theme.warning} label="جارٍ البث" value={stats.broadcasting} sub="طلبات في التوزيع" />
              <StatCard icon={Package} color={Theme.primary} label="قيد التجهيز" value={stats.fulfilling} sub="تخصيصات نشطة" />
              <StatCard icon={Truck} color={Theme.purple} label="في الطريق" value={stats.delivering} sub="طلبات بالتوصيل" />
              <StatCard icon={CheckCircle2} color={Theme.success} label="مكتملة" value={stats.completedToday} sub="منذ بداية اليوم" />
              <StatCard icon={AlertTriangle} color={Theme.danger} label="فاشلة/عالقة" value={stats.stuck} sub="تحتاج تدخل" />
              <StatCard icon={Activity} color={Theme.text} label="أحداث 24س" value={events.length} sub="حجم النشاط" />
            </View>

            <Text style={styles.section}>أدوات التحكم</Text>
            <NavCard icon={Package} color={Theme.primary} label="مركز الطلبات" sub="جدول + إجراءات تحكم" onPress={() => router.push('/admin/orders' as any)} />
            <NavCard icon={Truck} color={Theme.purple} label="غرفة تحكم التوصيل" sub="أسطول السائقين · طابور التوزيع · أدوات" onPress={() => router.push('/admin/dispatch' as any)} />
            <NavCard icon={FlaskConical} color={Theme.success} label="التحاليل والأشعة" sub="حجوزات · تأمين معلّق · منزلي · فشل" onPress={() => router.push('/admin/clinical' as any)} />
            <NavCard icon={Pill} color={Theme.warning} label="صحة المرضى" sub="أدوية مزمنة · التزام · قياسات · تنبيهات" onPress={() => router.push('/admin/health-analytics' as any)} />
            <NavCard icon={FileSearch} color={Theme.warning} label="تدفق الأحداث المباشر" sub="جميع التغيرات في النظام" onPress={() => router.push('/admin/events' as any)} />
            <NavCard icon={Heart} color={Theme.danger} label="صحة النظام" sub="العالقون + أدوات الإصلاح" onPress={() => router.push('/admin/health' as any)} />
            <NavCard icon={Shield} color={Theme.danger} label="صلاحيات الإدارة" sub="إلغاء قسري · إكمال · اعتماد تأمين · تعليق مزود" onPress={() => router.push('/admin/authority' as any)} />
            <NavCard icon={Activity} color={Theme.success} label="أداء المزودين" sub="درجة · قبول · إكمال · تأخر · استجابة" onPress={() => router.push('/admin/providers-performance' as any)} />
            <NavCard icon={Shield} color={Theme.primary} label="اعتماد المزودين" sub="موافقة · رفض · إيقاف · سيرة المزودين" onPress={() => router.push('/admin/providers' as any)} />
            <NavCard icon={Heart} color={Theme.accent} label="ملف المريض 360" sub="طلبات نشطة · سجل · تأمين · إنفاق" onPress={() => router.push('/admin/patient' as any)} />
            <NavCard icon={DollarSign} color={Theme.success} label="التحكم المالي" sub="إيرادات · معاملات · استرداد" onPress={() => router.push('/admin/finance' as any)} />
            <NavCard icon={RotateCcw} color={Theme.warning} label="طابور الاسترداد" sub="اعتماد / رفض طلبات الاسترداد" onPress={() => router.push('/admin/refunds' as any)} />

            <Text style={styles.section}>آخر 5 أحداث</Text>
            {events.slice(0, 5).map((e: any) => (
              <TouchableOpacity key={e.id || `${e.type}_${e.createdAt}`} onPress={() => router.push(`/admin/trace/${e.entity_id}?type=${e.entity_type}` as any)} activeOpacity={0.85}>
                <GlassCard style={{ padding: 10, marginTop: 6 } as any}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.evDot, { backgroundColor: typeColor(e.type) + '40' }]}>
                      <ListTree color={typeColor(e.type)} size={12} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.evType}>{e.type}</Text>
                      <Text style={styles.evSub} numberOfLines={1}>{e.entity_type} #{(e.entity_id || '').slice(0, 8)} · {timeAgo(e.createdAt)}</Text>
                    </View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

function StatCard({ icon: Icon, color, label, value, sub }: any) {
  return (
    <View style={[styles.statCard, { borderColor: color + '50' }]}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}><Icon color={color} size={18} /></View>
      <Text style={[styles.statVal, { color }]}>{value}</Text>
      <Text style={styles.statLbl}>{label}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

function NavCard({ icon: Icon, color, label, sub, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 12 } as any}>
        <View style={[styles.navIcon, { backgroundColor: color + '20' }]}><Icon color={color} size={20} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.navLabel}>{label}</Text>
          <Text style={styles.navSub}>{sub}</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

function deriveStats(events: any[]) {
  // Aggregate by entity_id, take latest event per order
  const latestByOrder = new Map<string, any>();
  for (const e of events) {
    if (e.entity_type !== 'order') continue;
    const cur = latestByOrder.get(e.entity_id);
    if (!cur || new Date(e.createdAt) > new Date(cur.createdAt)) latestByOrder.set(e.entity_id, e);
  }
  let broadcasting = 0, fulfilling = 0, delivering = 0, completedToday = 0, stuck = 0;
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  for (const e of latestByOrder.values()) {
    if (e.type === 'order.completed' && new Date(e.createdAt) >= startOfDay) completedToday++;
    if (e.type === 'order.cancelled') continue;
  }
  // From all events
  for (const e of events) {
    if (e.type === 'broadcast.sent') broadcasting++;
  }
  // Approximate active counts via latest event per order
  for (const e of latestByOrder.values()) {
    if (['broadcast.sent', 'broadcast.accepted'].includes(e.type)) broadcasting++;
    if (e.type === 'allocation.updated' && /preparing|ready/.test(e.reason_code || '')) fulfilling++;
    if (e.type === 'allocation.updated' && /out_for_delivery/.test(e.reason_code || '')) delivering++;
  }
  // Stuck: broadcast.sent older than 15 min with no follow-up
  const cutoff = Date.now() - 15 * 60_000;
  const byOrder: Record<string, any[]> = {};
  for (const e of events) { if (!byOrder[e.entity_id]) byOrder[e.entity_id] = []; byOrder[e.entity_id].push(e); }
  for (const arr of Object.values(byOrder)) {
    const latest = arr.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    if (latest?.type === 'broadcast.sent' && new Date(latest.createdAt).getTime() < cutoff) stuck++;
  }
  return { broadcasting, fulfilling, delivering, completedToday, stuck };
}

export function timeAgo(d?: string | Date) {
  if (!d) return '';
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m}د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h}س`;
  return `منذ ${Math.floor(h / 24)}ي`;
}

export function typeColor(type: string) {
  if (type?.startsWith('order.completed')) return Theme.success;
  if (type?.startsWith('order.cancelled') || type?.includes('rejected')) return Theme.danger;
  if (type?.startsWith('broadcast.')) return Theme.warning;
  if (type?.startsWith('substitute.')) return Theme.primary;
  if (type?.startsWith('allocation.')) return Theme.purple;
  return Theme.text;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 6 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 20 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { width: '31%', backgroundColor: Theme.surface, borderRadius: 12, padding: 10, borderWidth: 1, alignItems: 'center' },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statVal: { fontSize: 20, fontWeight: '900' },
  statLbl: { color: Theme.text, fontSize: 11, fontWeight: '900', marginTop: 2 },
  statSub: { color: Theme.textMuted, fontSize: 9, textAlign: 'center', marginTop: 2 },
  section: { color: Theme.textMuted, fontSize: 12, fontWeight: '900', marginTop: 18, marginBottom: 4 },
  navIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  navLabel: { color: Theme.text, fontSize: 14, fontWeight: '900' },
  navSub: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  evDot: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  evType: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  evSub: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
});
