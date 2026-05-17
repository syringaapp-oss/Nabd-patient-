import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, AlertTriangle, Pill, FileText, Sparkles, MapPin, Truck } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

const CATEGORIES = [
  { key: 'medications', icon: '💊', color: '#0EA5E9' },
  { key: 'vitamins', icon: '🌿', color: '#10B981' },
  { key: 'skincare', icon: '✨', color: '#EC4899' },
  { key: 'baby', icon: '👶', color: '#F59E0B' },
  { key: 'personal_care', icon: '🧼', color: '#8B5CF6' },
  { key: 'medical_devices', icon: '🩺', color: '#EF4444' },
];

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [popular, setPopular] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const med = await api.medicines.list();
      setPopular((med || []).slice(0, 6));
    } catch (e) {}
    finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 18 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}
      >
        {/* Greeting */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('home.hello')} 👋</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name || ''}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/emergency')} style={styles.emergencyDot}>
            <AlertTriangle color={Theme.danger} size={20} />
          </TouchableOpacity>
        </View>

        {/* Hero banner: how it works */}
        <GlassCard style={styles.heroBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{t('home.hero_title')}</Text>
            <Text style={styles.heroSub}>{t('home.hero_sub')}</Text>
          </View>
          <View style={styles.heroIcon}><Truck color="#fff" size={28} /></View>
        </GlassCard>

        {/* Search */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/search')} activeOpacity={0.8}>
          <GlassCard style={{ padding: 14, marginBottom: 22, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, marginHorizontal: 6 }}>🔍</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 14, flex: 1, paddingHorizontal: 8 }}>{t('home.search_placeholder')}</Text>
          </GlassCard>
        </TouchableOpacity>

        {/* Quick actions — pharmacy only */}
        <Text style={styles.section}>{t('home.quick_actions')}</Text>
        <View style={styles.quickGrid}>
          <QuickCard icon={<Pill color={Theme.primary} size={24} />} title={t('home.order_medicine')} onPress={() => router.push('/(tabs)/search')} bgColor={Theme.primarySoft} />
          <QuickCard icon={<FileText color={Theme.accent} size={24} />} title={t('home.upload_prescription')} onPress={() => router.push('/(tabs)/health')} bgColor={Theme.accentSoft} />
          <QuickCard icon={<MapPin color={Theme.purple} size={24} />} title={t('home.my_orders')} onPress={() => router.push('/(tabs)/health')} bgColor="rgba(139,92,246,0.12)" />
          <QuickCard icon={<AlertTriangle color={Theme.danger} size={24} />} title={t('home.emergency')} onPress={() => router.push('/emergency')} bgColor={Theme.dangerSoft} />
        </View>

        {/* Categories */}
        <Text style={styles.section}>{t('home.categories')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} style={{ marginBottom: 18 }}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity key={c.key} onPress={() => router.push(`/(tabs)/search?cat=${c.key}` as any)} style={[styles.catChip, { backgroundColor: c.color + '12', borderColor: c.color + '40' }]}>
              <Text style={{ fontSize: 26 }}>{c.icon}</Text>
              <Text style={[styles.catLabel, { color: c.color }]}>{t(`cat.${c.key}`)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Popular */}
        <Text style={styles.section}>{t('home.popular_medicines')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} style={{ marginBottom: 18 }}>
          {popular.map((m) => (
            <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.popCard}>
              <Text style={{ fontSize: 38, textAlign: 'center', marginBottom: 8 }}>💊</Text>
              <Text numberOfLines={2} style={styles.popName}>{m.name_ar}</Text>
              <Text style={styles.popPrice}>{m.price} {t('common.currency')}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </ScrollView>
    </ScreenGradient>
  );
}

function QuickCard({ icon, title, onPress, bgColor }: { icon: React.ReactNode; title: string; onPress: () => void; bgColor: string }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ width: '47%' }}>
      <GlassCard style={{ padding: 18, minHeight: 110, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: bgColor, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>{icon}</View>
        <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>{title}</Text>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  greet: { color: Theme.textMuted, fontSize: 13 },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 2 },
  emergencyDot: { width: 44, height: 44, borderRadius: 14, backgroundColor: Theme.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  heroBanner: { padding: 18, marginBottom: 18, flexDirection: 'row', alignItems: 'center', backgroundColor: '#0EA5E9', borderColor: '#0EA5E9' },
  heroTitle: { color: '#fff', fontWeight: '900', fontSize: 16 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 4, lineHeight: 18 },
  heroIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '800', fontSize: 15, marginBottom: 10, marginTop: 6 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 22 },
  catChip: { width: 100, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1 },
  catLabel: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  popCard: { width: 140, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  popName: { color: Theme.text, fontSize: 12, fontWeight: '700', minHeight: 32 },
  popPrice: { color: Theme.primary, fontWeight: '900', fontSize: 14, marginTop: 6 },
});
