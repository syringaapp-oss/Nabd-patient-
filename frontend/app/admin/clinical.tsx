import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, FlaskConical, Scan, Home, Building2, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { timeAgo } from './index';

export default function AdminClinical() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'labs' | 'rad'>('labs');
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'insurance_pending' | 'home' | 'failed'>('all');

  const load = useCallback(async () => {
    try {
      const apiCall = tab === 'labs' ? api.labs2.adminAll : api.radiology2.adminAll;
      const filters: any = {};
      if (filter === 'insurance_pending') filters.insurance_status = 'pending';
      if (filter === 'home') filters.location_type = 'home';
      if (filter === 'failed') filters.status = 'cancelled';
      const r = await apiCall(filters);
      setList(Array.isArray(r) ? r : []);
    } catch { setList([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, [tab, filter]);
  useEffect(() => { load(); const t = setInterval(load, 12000); return () => clearInterval(t); }, [load]);

  const stats = useMemo(() => {
    let pending = 0, home = 0, cancelled = 0;
    for (const b of list) {
      if (b.insurance_status === 'pending') pending++;
      if (b.location_type === 'home') home++;
      if (b.state === 'cancelled') cancelled++;
    }
    return { total: list.length, pending, home, cancelled };
  }, [list]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>التحاليل والأشعة</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabsRow}>
        <TouchableOpacity onPress={() => setTab('labs')} style={[styles.tab, tab === 'labs' && styles.tabActive]}>
          <FlaskConical color={tab === 'labs' ? '#fff' : Theme.text} size={14} />
          <Text style={[styles.tabTxt, tab === 'labs' && { color: '#fff' }]}>تحاليل</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('rad')} style={[styles.tab, tab === 'rad' && styles.tabActive]}>
          <Scan color={tab === 'rad' ? '#fff' : Theme.text} size={14} />
          <Text style={[styles.tabTxt, tab === 'rad' && { color: '#fff' }]}>أشعة</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statRow}>
        <Stat label="الإجمالي" val={stats.total} color={Theme.text} />
        <Stat label="تأمين معلف" val={stats.pending} color={Theme.warning} />
        <Stat label="منزلي" val={stats.home} color={Theme.purple} />
        <Stat label="ملغي" val={stats.cancelled} color={Theme.danger} />
      </View>

      <View style={styles.filterRow}>
        {[{ k: 'all', l: 'الكل' }, { k: 'insurance_pending', l: 'تأمين معلف' }, { k: 'home', l: 'منزلي' }, { k: 'failed', l: 'فاشل' }].map((f) => (
          <TouchableOpacity key={f.k} onPress={() => setFilter(f.k as any)} style={[styles.fBtn, filter === f.k && styles.fActive]}>
            <Text style={[styles.fTxt, filter === f.k && { color: '#fff' }]}>{f.l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(b: any) => b.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={<Text style={{ color: Theme.textMuted, textAlign: 'center', marginTop: 30 }}>لا توجد حجوزات</Text>}
          renderItem={({ item: b }) => (
            <TouchableOpacity onPress={() => router.push(`/admin/trace/${b.id}?type=${tab === 'labs' ? 'lab_booking' : 'radiology_booking'}` as any)}>
              <GlassCard style={{ padding: 10, marginBottom: 8 } as any}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {b.location_type === 'home' ? <Home color={Theme.warning} size={14} /> : <Building2 color={Theme.primary} size={14} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bName}>{b.patient_name || 'مريض'} · #{(b.tracking_id || b.id).slice(0, 8)}</Text>
                    <Text style={styles.bMeta}>{(b.items || []).length} خدمة · {b.state} · {b.total} ر.س · {timeAgo(b.createdAt)}</Text>
                  </View>
                  {b.payment_method === 'insurance' && (
                    <View style={[styles.insBadge, { backgroundColor: b.insurance_status === 'pending' ? Theme.warningSoft : b.insurance_status === 'approved' ? Theme.successSoft : Theme.dangerSoft }]}>
                      <ShieldCheck color={b.insurance_status === 'pending' ? Theme.warning : b.insurance_status === 'approved' ? Theme.success : Theme.danger} size={10} />
                      <Text style={[styles.insTxt, { color: b.insurance_status === 'pending' ? Theme.warning : b.insurance_status === 'approved' ? Theme.success : Theme.danger }]}>{b.insurance_status}</Text>
                    </View>
                  )}
                </View>
              </GlassCard>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenGradient>
  );
}

function Stat({ label, val, color }: any) {
  return (
    <View style={[styles.statBox, { borderColor: color + '50' }]}>
      <Text style={[styles.statVal, { color }]}>{val}</Text>
      <Text style={styles.statLbl}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  tabsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 6 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 10, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  statRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, marginTop: 10 },
  statBox: { flex: 1, padding: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center', backgroundColor: Theme.surface },
  statVal: { fontSize: 18, fontWeight: '900' },
  statLbl: { color: Theme.textMuted, fontSize: 9, marginTop: 2 },
  filterRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, paddingVertical: 8 },
  fBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
  fActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  fTxt: { color: Theme.text, fontSize: 10, fontWeight: '900' },
  bName: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  bMeta: { color: Theme.textMuted, fontSize: 10, marginTop: 2 },
  insBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  insTxt: { fontSize: 8, fontWeight: '900' },
});
