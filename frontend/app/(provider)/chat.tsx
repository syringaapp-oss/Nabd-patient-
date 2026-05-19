import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, MessageCircle } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function ProviderChatList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [threads, setThreads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data: any = await api.chat.myThreads();
      setThreads(Array.isArray(data) ? data : []);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.iconBtn}><ChevronLeft color={Theme.text} size={20} /></TouchableOpacity>
        <Text style={s.title}>المحادثات</Text>
        <View style={{ width: 40 }} />
      </View>
      {loading ? <ActivityIndicator color={Theme.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={threads}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Theme.primary} />}
          ListEmptyComponent={
            <GlassCard style={{ padding: 32, alignItems: 'center', gap: 8 }}>
              <MessageCircle color={Theme.textMuted} size={32} />
              <Text style={{ color: Theme.textMuted }}>لا توجد محادثات بعد</Text>
            </GlassCard>
          }
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/chat/${item.booking_kind}/${item.booking_id}` as any)} activeOpacity={0.85}>
              <GlassCard style={s.row}>
                <View style={s.avatar}><MessageCircle color={Theme.primary} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.name} numberOfLines={1}>{item.booking_kind} · {String(item.booking_id).slice(0, 8)}</Text>
                  <Text style={s.last} numberOfLines={1}>{item.last_message || 'ابدأ المحادثة'}</Text>
                </View>
                {item.unread_provider > 0 && (
                  <View style={s.badge}><Text style={s.badgeTxt}>{item.unread_provider}</Text></View>
                )}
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
  row: { padding: 12, marginBottom: 8, flexDirection: 'row', gap: 12, alignItems: 'center' } as any,
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  name: { color: Theme.text, fontWeight: '900', fontSize: 13 },
  last: { color: Theme.textMuted, fontSize: 12, marginTop: 2 },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: Theme.danger, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: '#fff', fontWeight: '900', fontSize: 11 },
});
