import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Inbox } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi, REQUEST_STATUS_LABEL_AR, REQUEST_TYPE_LABEL_AR } from '@/src/api/provider';
import { typeIcon, typeColor, statusColor, statusSoftBg, timeAgoAr } from '@/src/utils/providerHelpers';

const STATUS_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'pending', label: 'بانتظار' },
  { key: 'accepted', label: 'مقبول' },
  { key: 'in_progress', label: 'قيد التنفيذ' },
  { key: 'completed', label: 'مكتمل' },
  { key: 'rejected', label: 'مرفوض' },
];
const TYPE_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'pharmacy', label: 'صيدلية' },
  { key: 'lab', label: 'مختبر' },
  { key: 'radiology', label: 'أشعة' },
  { key: 'doctor', label: 'استشارة' },
  { key: 'home_care', label: 'رعاية منزلية' },
];

export default function RequestsList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      const res = await providerApi.requests.list({
        status: statusFilter === 'all' ? undefined : statusFilter,
        type: typeFilter === 'all' ? undefined : typeFilter,
        limit: 100,
      });
      setItems(res?.items || []);
    } catch (e: any) {
      console.warn('requests load failed', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.title}>الطلبات الواردة</Text>
      </View>

      {/* PHARMACY HUB CTA */}
      <TouchableOpacity onPress={() => router.push('/(provider)/pharmacy/orders' as any)} activeOpacity={0.85} style={{ marginHorizontal: 14, marginTop: 6 }}>
        <GlassCard style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Inbox color={Theme.primary} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }}>لوحة طلبات الصيدلية</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }}>عرض الطلبات في 5 مراحل · مراجعة السلة · انتظار العميل · جارٍ · مكتملة</Text>
          </View>
          <ChevronLeft color={Theme.textMuted} size={16} style={{ transform: [{ rotate: '180deg' }] }} />
        </GlassCard>
      </TouchableOpacity>

      {/* STATUS FILTER PILLS */}
      <View style={{ paddingHorizontal: 14, paddingTop: 6 }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={STATUS_FILTERS}
          keyExtractor={(it) => it.key}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setStatusFilter(item.key)} activeOpacity={0.85} style={[styles.pill, statusFilter === item.key && styles.pillActive]}>
              <Text style={[styles.pillTxt, statusFilter === item.key && styles.pillTxtActive]}>{item.label}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* TYPE FILTER PILLS */}
      <View style={{ paddingHorizontal: 14, paddingTop: 4 }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={TYPE_FILTERS}
          keyExtractor={(it) => it.key}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setTypeFilter(item.key)} activeOpacity={0.85} style={[styles.pillSm, typeFilter === item.key && styles.pillSmActive]}>
              <Text style={[styles.pillTxtSm, typeFilter === item.key && styles.pillTxtSmActive]}>{item.label}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* LIST */}
      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 80 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 28, alignItems: 'center', marginTop: 20 }}>
              <Inbox color={Theme.textSubtle} size={32} />
              <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد طلبات بهذا الفلتر</Text>
            </GlassCard>
          }
          renderItem={({ item }) => <RequestRow req={item} onPress={() => router.push(`/(provider)/requests/${item.id}` as any)} />}
        />
      )}
    </ScreenGradient>
  );
}

function RequestRow({ req, onPress }: { req: any; onPress: () => void }) {
  const TypeIcon = typeIcon(req.type);
  const tColor = typeColor(req.type);
  const sColor = statusColor(req.status);
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
      <GlassCard style={{ padding: 14, marginBottom: 10, flexDirection: 'row', gap: 12 }}>
        <View style={[styles.typeIconWrap, { backgroundColor: tColor + '20' }]}><TypeIcon color={tColor} size={22} /></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.title2} numberOfLines={1}>{req.patient?.name}</Text>
            <View style={[styles.statusPill, { backgroundColor: statusSoftBg(req.status), borderColor: sColor + '40' }]}>
              <Text style={[styles.statusPillTxt, { color: sColor }]}>{REQUEST_STATUS_LABEL_AR[req.status]}</Text>
            </View>
          </View>
          <Text style={styles.summary} numberOfLines={1}>{req.summary_ar || REQUEST_TYPE_LABEL_AR[req.type]}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{timeAgoAr(req.createdAt)}</Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.meta}>{(req.amount_total || 0).toFixed(0)} {req.currency || 'SAR'}</Text>
            {req.priority === 'urgent' && (<><Text style={styles.metaDot}>·</Text><Text style={[styles.meta, { color: Theme.danger, fontWeight: '900' }]}>عاجل</Text></>)}
          </View>
        </View>
        <ChevronLeft color={Theme.textSubtle} size={18} style={{ alignSelf: 'center' }} />
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: Theme.text, fontSize: 22, fontWeight: '900' },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  pillActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  pillTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  pillTxtActive: { color: '#fff' },
  pillSm: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: 'transparent' },
  pillSmActive: { backgroundColor: Theme.surface, borderColor: Theme.primary },
  pillTxtSm: { color: Theme.textMuted, fontSize: 11, fontWeight: '700' },
  pillTxtSmActive: { color: Theme.primary },
  typeIconWrap: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title2: { color: Theme.text, fontSize: 14, fontWeight: '800', flex: 1 },
  summary: { color: Theme.textMuted, fontSize: 12, marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 6 },
  meta: { color: Theme.textSubtle, fontSize: 10 },
  metaDot: { color: Theme.textSubtle, fontSize: 10 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  statusPillTxt: { fontSize: 10, fontWeight: '900' },
});
