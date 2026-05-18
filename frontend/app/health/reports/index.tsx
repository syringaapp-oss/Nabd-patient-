import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, FileText, ChevronLeft, ChevronRight, Search as SearchIcon, AlertOctagon } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { formatDateTime } from '@/src/utils/calendar';

const Chevron = () => (isRTL() ? <ChevronLeft color={Theme.textMuted} size={16} /> : <ChevronRight color={Theme.textMuted} size={16} />);

const TYPE_LABELS: Record<string, string> = {
  clinic_note: 'تقرير عيادة',
  discharge_summary: 'تقرير خروج',
  surgery_report: 'تقرير جراحة',
  consultation_note: 'تقرير استشارة',
  second_opinion: 'رأي طبي ثاني',
  medical_certificate: 'شهادة طبية',
  referral: 'تحويل طبي',
  other: 'تقرير أخر',
};

export default function MedicalReportsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState<string>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems((await api.medicalReports.mine({ q: q.trim() || undefined, type: type === 'all' ? undefined : type })) || []); }
    finally { setLoading(false); setRefreshing(false); }
  }, [q, type]);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><X color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={styles.topTitle}>التقارير الطبية</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={{ paddingHorizontal: 16, marginTop: 6 }}>
        <GlassCard style={{ padding: 4 }}>
          <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 10 }}>
            <SearchIcon color={Theme.textMuted} size={16} />
            <TextInput value={q} onChangeText={setQ} placeholder="ابحث في التقارير..." placeholderTextColor={Theme.textSubtle} returnKeyType="search" style={[styles.search, { textAlign: isRTL() ? 'right' : 'left' }]} />
          </View>
        </GlassCard>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 10 }}>
        {[{ k: 'all', l: 'الكل' }, ...Object.entries(TYPE_LABELS).map(([k, l]) => ({ k, l }))].map((f) => (
          <TouchableOpacity key={f.k} onPress={() => setType(f.k)} style={[styles.chip, type === f.k && styles.chipActive]}>
            <Text style={[styles.chipTxt, type === f.k && { color: Theme.primary }]}>{f.l}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : items.length === 0 ? (
          <GlassCard style={{ padding: 24, marginTop: 8 }}>
            <Text style={{ color: Theme.textMuted, textAlign: 'center', fontSize: 13 }}>لا توجد تقارير طبية حتى الآن</Text>
            <Text style={{ color: Theme.textSubtle, textAlign: 'center', fontSize: 11, marginTop: 6 }}>ستظهر تقارير الأطباء والمستشفيات هنا تلقائياً</Text>
          </GlassCard>
        ) : (
          <View style={{ gap: 10 }}>
            {items.map((m: any) => (
              <TouchableOpacity key={m.id} activeOpacity={0.85} onPress={() => router.push(`/health/reports/${m.id}` as any)}>
                <GlassCard style={{ padding: 14 }}>
                  <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.icBox, m.critical && { backgroundColor: Theme.dangerSoft || '#FEE2E2' }]}>
                      {m.critical ? <AlertOctagon color={Theme.danger} size={20} /> : <FileText color={Theme.primary} size={20} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 14 }} numberOfLines={1}>{m.title_ar}</Text>
                      {!!m.summary && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={2}>{m.summary}</Text>}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 }}>
                        <Text style={{ color: Theme.primary, fontSize: 10, fontWeight: '800' }}>{TYPE_LABELS[m.report_type] || m.report_type}</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 10 }}>•</Text>
                        <Text style={{ color: Theme.textMuted, fontSize: 10 }}>{formatDateTime(m.issued_at || m.createdAt)}</Text>
                      </View>
                      {!!m.doctor_name && <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 2 }}>د. {m.doctor_name}</Text>}
                    </View>
                    <Chevron />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  topTitle: { color: Theme.text, fontWeight: '900', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.bgSoft, alignItems: 'center', justifyContent: 'center' },
  search: { flex: 1, color: Theme.text, fontSize: 13, paddingVertical: 12, paddingHorizontal: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: Theme.borderSoft },
  chipActive: { borderColor: Theme.primary, backgroundColor: Theme.primarySoft },
  chipTxt: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  icBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
