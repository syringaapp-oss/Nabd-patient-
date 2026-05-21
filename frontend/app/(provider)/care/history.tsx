/**
 * Doctor — Consultation History.
 * Lists past prescriptions (== completed consultations) created by the logged-in doctor.
 * Source: api.prescriptions.doctorMine().
 */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Search, ClipboardList, Calendar, User as UserIcon, Pill } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';
import { isRTL } from '@/src/i18n';

export default function ConsultationHistory() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const Back = isRTL() ? ChevronRight : ChevronLeft;
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api.prescriptions.doctorMine().catch(() => []);
      setRows(Array.isArray(d) ? d : []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter((r) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    const d = (r.diagnosis || '').toLowerCase();
    const items = (r.items || []).map((it: any) => `${it.medicine_name_ar || ''} ${it.medicine_name_en || ''}`).join(' ').toLowerCase();
    return d.includes(q) || items.includes(q);
  });

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><Back color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>سجل الاستشارات</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={s.searchBox}>
        <Search color={Theme.textMuted} size={16} />
        <TextInput value={query} onChangeText={setQuery} placeholder="بحث في التشخيص أو الأدوية..." placeholderTextColor={Theme.textSubtle} style={s.searchInput} />
      </View>
      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 40 }} /> : (
        <FlatList
          data={filtered}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={<GlassCard style={{ padding: 28, alignItems: 'center', gap: 8, marginTop: 30 }}><ClipboardList color={Theme.textMuted} size={28} /><Text style={{ color: Theme.textMuted }}>لا توجد استشارات في السجل بعد</Text></GlassCard>}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/(provider)/care/complete/${item.appointment_id || item.id}` as any)} activeOpacity={0.85}>
              <GlassCard style={s.row}>
                <View style={s.ic}><Pill color={Theme.primary} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.diag} numberOfLines={1}>{item.diagnosis || 'بدون تشخيص'}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <UserIcon color={Theme.textMuted} size={11} />
                    <Text style={s.meta}>{String(item.patient_id || '').slice(0, 8).toUpperCase()}</Text>
                    <Calendar color={Theme.textMuted} size={11} />
                    <Text style={s.meta}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-SA') : ''}</Text>
                  </View>
                  <Text style={s.items} numberOfLines={1}>{(item.items || []).map((it: any) => it.medicine_name_ar || it.medicine_name_en).join('، ') || 'بدون أدوية'}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: item.state === 'COMPLETED' || item.state === 'DELIVERED' ? Theme.successSoft : Theme.warningSoft }]}>
                  <Text style={{ color: item.state === 'COMPLETED' || item.state === 'DELIVERED' ? Theme.success : Theme.warning, fontSize: 10, fontWeight: '900' }}>{item.state || 'CREATED'}</Text>
                </View>
              </GlassCard>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenGradient>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Theme.borderSoft },
  title: { flex: 1, color: Theme.text, fontWeight: '900', fontSize: 17 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  searchInput: { flex: 1, color: Theme.text, fontSize: 13 },
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'center' } as any,
  ic: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  diag: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  meta: { color: Theme.textMuted, fontSize: 10 },
  items: { color: Theme.textMuted, fontSize: 11, marginTop: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
});
