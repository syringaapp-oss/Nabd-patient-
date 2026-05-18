import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, FlaskConical, Scan, Home, Building2, FileText, ShieldCheck, CheckCircle2, XCircle, Eye } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

const TABS = [
  { key: 'labs', label: 'التحاليل', icon: FlaskConical },
  { key: 'rad', label: 'الأشعة', icon: Scan },
];

const STATUS_LABEL: Record<string, string> = {
  created: 'جديد', pending: 'بانتظار', confirmed: 'مؤكد', sample_collected: 'تم أخذ العينة', in_progress: 'تحت الفحص', reported: 'تم إصدار التقرير', report_published: 'تم إصدار التقرير', cancelled: 'ملغي',
};

export default function ProviderClinicalInbox() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'labs' | 'rad'>('labs');
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const r = tab === 'labs' ? await api.labs2.providerInbox() : await api.radiology2.providerInbox();
      setList(Array.isArray(r) ? r : []);
    } catch { setList([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, [tab]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const transition = async (id: string, state: string) => {
    setBusy(id + state);
    try {
      if (tab === 'labs') await api.labs.transition(id, state);
      else await api.radiology.transition(id, state);
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(''); }
  };

  const setInsurance = async (id: string, status: 'approved' | 'rejected') => {
    setBusy(id + status);
    try {
      if (tab === 'labs') await api.labs2.updateInsurance(id, status);
      else await api.radiology2.updateInsurance(id, status);
      await load();
    } catch (e: any) { Alert.alert('خطأ', e?.message || ''); }
    finally { setBusy(''); }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ArrowRight color={Theme.text} size={18} /></TouchableOpacity>
        <Text style={styles.title}>حجوزات المريضين</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabsRow}>
        {TABS.map(t => (
          <TouchableOpacity key={t.key} onPress={() => setTab(t.key as any)} style={[styles.tab, tab === t.key && styles.tabActive]}>
            <t.icon color={tab === t.key ? '#fff' : Theme.text} size={14} />
            <Text style={[styles.tabTxt, tab === t.key && { color: '#fff' }]}>{t.label}</Text>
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
          renderItem={({ item: b }) => {
            const isHome = b.location_type === 'home';
            const status = b.state;
            const insurancePending = b.payment_method === 'insurance' && b.insurance_status === 'pending';
            const canConfirm = status === 'created' || status === 'pending';
            return (
              <GlassCard style={{ padding: 12, marginBottom: 10 } as any}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[styles.icon, { backgroundColor: isHome ? Theme.warningSoft : Theme.primarySoft }]}>
                    {isHome ? <Home color={Theme.warning} size={16} /> : <Building2 color={Theme.primary} size={16} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{b.patient_name || 'مريض'} · {b.tracking_id?.slice(0, 8)}</Text>
                    <Text style={styles.sub}>{(b.items || []).length} خدمة · {STATUS_LABEL[status] || status} · {b.total} ر.س</Text>
                    <Text style={styles.time}>{new Date(b.scheduled_at).toLocaleString('ar')}</Text>
                  </View>
                  {insurancePending && <View style={styles.insBadge}><ShieldCheck color={Theme.warning} size={11} /><Text style={styles.insTxt}>تأمين معلّق</Text></View>}
                </View>

                {(b.documents || []).length > 0 && (
                  <View style={styles.docsRow}>
                    <FileText color={Theme.textMuted} size={11} />
                    <Text style={styles.docsTxt}>{b.documents.length} مستند مرفع</Text>
                  </View>
                )}

                {insurancePending && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity disabled={!!busy} onPress={() => setInsurance(b.id, 'approved')} style={[styles.actBtn, { backgroundColor: Theme.success }]}>
                      <CheckCircle2 color="#fff" size={12} /><Text style={styles.actTxt}>قبول التأمين</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={!!busy} onPress={() => setInsurance(b.id, 'rejected')} style={[styles.actBtn, { backgroundColor: Theme.danger }]}>
                      <XCircle color="#fff" size={12} /><Text style={styles.actTxt}>رفض التأمين</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.actionRow}>
                  {canConfirm && (
                    <TouchableOpacity disabled={!!busy} onPress={() => transition(b.id, 'confirmed')} style={[styles.actBtn, { backgroundColor: Theme.primary }]}>
                      <Text style={styles.actTxt}>تأكيد</Text>
                    </TouchableOpacity>
                  )}
                  {status === 'confirmed' && tab === 'labs' && (
                    <TouchableOpacity disabled={!!busy} onPress={() => transition(b.id, 'sample_collected')} style={[styles.actBtn, { backgroundColor: Theme.warning }]}>
                      <Text style={styles.actTxt}>تم أخذ العينة</Text>
                    </TouchableOpacity>
                  )}
                  {(status === 'sample_collected' || status === 'confirmed') && (
                    <TouchableOpacity disabled={!!busy} onPress={() => transition(b.id, tab === 'labs' ? 'reported' : 'report_published')} style={[styles.actBtn, { backgroundColor: Theme.success }]}>
                      <Text style={styles.actTxt}>إصدار التقرير</Text>
                    </TouchableOpacity>
                  )}
                  {status !== 'cancelled' && status !== 'reported' && status !== 'report_published' && (
                    <TouchableOpacity disabled={!!busy} onPress={() => transition(b.id, 'cancelled')} style={[styles.actBtn, { backgroundColor: Theme.bgSoft }]}>
                      <Text style={[styles.actTxt, { color: Theme.danger }]}>إلغاء</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </GlassCard>
            );
          }}
        />
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  tabsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.text, fontWeight: '900', fontSize: 12 },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 3 },
  time: { color: Theme.textSubtle, fontSize: 10, marginTop: 2 },
  insBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: Theme.warningSoft, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  insTxt: { color: Theme.warning, fontSize: 9, fontWeight: '900' },
  docsRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  docsTxt: { color: Theme.textMuted, fontSize: 10 },
  actionRow: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  actTxt: { color: '#fff', fontSize: 11, fontWeight: '900' },
});
