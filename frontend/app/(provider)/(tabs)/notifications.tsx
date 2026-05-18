import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCheck } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { providerApi } from '@/src/api/provider';
import { timeAgoAr } from '@/src/utils/providerHelpers';

export default function Notifications() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const load = useCallback(async () => {
    try {
      const res = await providerApi.notifications.list({ unread_only: filter === 'unread', limit: 100 });
      setItems(res?.items || []);
      setUnread(res?.unread_count || 0);
    } catch (e: any) {
      console.warn('notif load failed', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = useCallback(() => { setRefreshing(true); load(); }, [load]);

  const markRead = async (id: string) => {
    try {
      await providerApi.notifications.markRead(id);
      load();
    } catch {}
  };
  const markAllRead = async () => {
    try {
      await providerApi.notifications.markAllRead();
      load();
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'فشل التحديث');
    }
  };

  const onItemPress = (n: any) => {
    if (!n.read) markRead(n.id);
    if (n.related_type === 'request' && n.related_id) {
      router.push(`/(provider)/requests/${n.related_id}` as any);
    }
  };

  return (
    <ScreenGradient>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>التنبيهات</Text>
          <Text style={styles.sub}>{unread > 0 ? `لديك ${unread} غير مقروءة` : 'تم قراءة الكل ✓'}</Text>
        </View>
        {unread > 0 && (
          <TouchableOpacity onPress={markAllRead} activeOpacity={0.85} style={styles.markAllBtn}>
            <CheckCheck color={Theme.primary} size={14} />
            <Text style={styles.markAllTxt}>تحديد الكل مقروء</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.tabsRow}>
        <TouchableOpacity onPress={() => setFilter('all')} activeOpacity={0.85} style={[styles.tab, filter === 'all' && styles.tabActive]}>
          <Text style={[styles.tabTxt, filter === 'all' && styles.tabTxtActive]}>الكل</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setFilter('unread')} activeOpacity={0.85} style={[styles.tab, filter === 'unread' && styles.tabActive]}>
          <Text style={[styles.tabTxt, filter === 'unread' && styles.tabTxtActive]}>غير المقروءة</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 80 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 28, alignItems: 'center', marginTop: 30 }}>
              <Bell color={Theme.textSubtle} size={32} />
              <Text style={{ color: Theme.textMuted, marginTop: 10, fontSize: 13 }}>لا توجد تنبيهات</Text>
            </GlassCard>
          }
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => onItemPress(item)} activeOpacity={0.85}>
              <GlassCard style={[styles.notifCard, !item.read && styles.notifUnread]}>
                <View style={[styles.notifIcon, { backgroundColor: !item.read ? Theme.primarySoft : Theme.bgSoft }]}>
                  <Bell color={!item.read ? Theme.primary : Theme.textMuted} size={16} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.notifTitle, !item.read && { fontWeight: '900', color: Theme.text }]} numberOfLines={1}>{item.title_ar}</Text>
                  {item.body_ar ? <Text style={styles.notifBody} numberOfLines={2}>{item.body_ar}</Text> : null}
                  <Text style={styles.notifTime}>{timeAgoAr(item.createdAt)}</Text>
                </View>
                {!item.read && <View style={styles.dotNew} />}
              </GlassCard>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 10 },
  title: { color: Theme.text, fontSize: 22, fontWeight: '900' },
  sub: { color: Theme.textMuted, fontSize: 12, marginTop: 2 },
  markAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Theme.primarySoft, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999 },
  markAllTxt: { color: Theme.primary, fontSize: 11, fontWeight: '800' },
  tabsRow: { flexDirection: 'row', paddingHorizontal: 14, gap: 8, paddingVertical: 6 },
  tab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: Theme.surface, borderWidth: 1, borderColor: Theme.borderSoft },
  tabActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  tabTxt: { color: Theme.textMuted, fontSize: 12, fontWeight: '800' },
  tabTxtActive: { color: '#fff' },
  notifCard: { padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 } as any,
  notifUnread: { backgroundColor: Theme.primarySoft, borderColor: Theme.primary + '30' } as any,
  notifIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  notifTitle: { color: Theme.text, fontSize: 13, fontWeight: '800' },
  notifBody: { color: Theme.textMuted, fontSize: 11, marginTop: 4, lineHeight: 16 },
  notifTime: { color: Theme.textSubtle, fontSize: 10, marginTop: 4 },
  dotNew: { width: 10, height: 10, borderRadius: 999, backgroundColor: Theme.primary },
});
