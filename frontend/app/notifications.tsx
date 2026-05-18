import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Bell, Check, FileText, Pill, FlaskConical, Scan, AlertCircle, Stethoscope } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { api } from '@/src/api/client';

export default function NotificationsCenter() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cat, setCat] = useState<string>('all');

  const categoryOf = (n: any): string => {
    const t = String(n.type || n.title_key || '').toLowerCase();
    if (t.includes('order') || t.includes('pharm')) return 'pharmacy';
    if (t.includes('lab') || t.includes('radiology') || t.includes('booking')) return 'bookings';
    if (t.includes('insurance')) return 'insurance';
    if (t.includes('delivery') || t.includes('dispatch') || t.includes('driver')) return 'delivery';
    if (t.includes('reminder') || t.includes('medication')) return 'reminders';
    if (t.includes('emergency') || t.includes('alert') || t.includes('critical')) return 'alerts';
    return 'alerts';
  };
  const filtered = cat === 'all' ? items : items.filter(n => categoryOf(n) === cat);
  const unreadCount = items.filter(n => !((n.read_by || []).length > 0 || n.read)).length;

  const load = useCallback(async () => {
    try { const l: any = await api.notifications2.list(); setItems(l || []); } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const markAllRead = async () => { try { await api.notifications2.markAllRead(); load(); } catch {} };
  const tap = async (n: any) => {
    try { if (n.id) await api.notifications2.markRead(n.id); } catch {}
    const route = n.action?.route || n.deep_link;
    if (route) router.push(route as any);
  };

  const iconFor = (n: any) => {
    const t = String(n.type || n.title_key || '').toLowerCase();
    if (t.includes('order') || t.includes('pharm')) return Pill;
    if (t.includes('lab')) return FlaskConical;
    if (t.includes('radiology')) return Scan;
    if (t.includes('emergency') || t.includes('alert')) return AlertCircle;
    if (t.includes('doctor') || t.includes('appointment')) return Stethoscope;
    if (t.includes('prescription')) return FileText;
    return Bell;
  };

  const colorFor = (n: any) => {
    const p = String(n.priority || '').toLowerCase();
    if (p === 'critical') return Theme.danger;
    if (p === 'high') return Theme.warning || '#F59E0B';
    return Theme.primary;
  };

  const title = (n: any) => n.title || n.title_key || 'إشعار';
  const body = (n: any) => n.body || n.body_key || '';

  return (
    <ScreenGradient>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}><ChevronLeft color={Theme.primary} size={22} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.h1}>الإشعارات</Text><Text style={styles.sub}>{items.length} إشعار · {unreadCount} غير مقروء</Text></View>
        <TouchableOpacity onPress={markAllRead} style={[styles.iconBtn, { backgroundColor: Theme.primary }]}><Check color="#fff" size={18} /></TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 6, paddingVertical: 10 }}>
        {[
          ['all', 'الكل'], ['pharmacy', 'صيدلية'], ['bookings', 'حجوزات'],
          ['delivery', 'توصيل'], ['insurance', 'تأمين'], ['reminders', 'تذكير'], ['alerts', 'تنبيهات'],
        ].map(([k, label]) => (
          <TouchableOpacity key={k} onPress={() => setCat(k)} style={[
            { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Theme.bgSoft, borderWidth: 1, borderColor: Theme.borderSoft },
            cat === k && { backgroundColor: Theme.primary, borderColor: Theme.primary },
          ]}>
            <Text style={{ color: cat === k ? '#fff' : Theme.text, fontSize: 11, fontWeight: '900' }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        {loading ? <ActivityIndicator color={Theme.primary} /> : filtered.length === 0 ? (
          <GlassCard style={{ padding: 30, alignItems: 'center' }}><Bell color={Theme.textMuted} size={40} /><Text style={{ color: Theme.text, fontWeight: '900', marginTop: 10 }}>لا توجد إشعارات</Text></GlassCard>
        ) : filtered.map((n: any, idx: number) => {
          const Icon = iconFor(n);
          const color = colorFor(n);
          const isRead = (n.read_by || []).length > 0 || n.read;
          return (
            <TouchableOpacity key={n.id || idx} onPress={() => tap(n)} activeOpacity={0.8}>
              <GlassCard style={{ padding: 12, marginBottom: 8, opacity: isRead ? 0.7 : 1, borderLeftWidth: 3, borderLeftColor: isRead ? Theme.borderSoft : color }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={[styles.icBox, { backgroundColor: color + '22' }]}><Icon color={color} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Theme.text, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>{title(n)}</Text>
                    <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={2}>{body(n)}</Text>
                    <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 4 }}>{new Date(n.createdAt || Date.now()).toLocaleString('ar-SA')}</Text>
                  </View>
                </View>
              </GlassCard>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  h1: { color: Theme.text, fontWeight: '900', fontSize: 18 },
  sub: { color: Theme.textMuted, fontSize: 11, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Theme.primarySoft, alignItems: 'center', justifyContent: 'center' },
  icBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
