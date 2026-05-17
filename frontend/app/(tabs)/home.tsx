import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, AlertTriangle, Pill, Stethoscope, FileText, Sparkles, ChevronLeft } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

const CATEGORIES = [
  { key: 'medications', icon: '💊', color: '#22D3EE' },
  { key: 'vitamins', icon: '🌿', color: '#34D399' },
  { key: 'skincare', icon: '✨', color: '#F472B6' },
  { key: 'baby', icon: '👶', color: '#FBBF24' },
  { key: 'personal_care', icon: '🧼', color: '#A78BFA' },
  { key: 'medical_devices', icon: '🩺', color: '#FB7185' },
];

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useApp();
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [popular, setPopular] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const [ph, med] = await Promise.all([api.providers.list('pharmacy'), api.medicines.list()]);
      setPharmacies(ph || []);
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
            <Text style={styles.userName}>{user?.full_name || ''}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/emergency')} style={styles.emergencyDot}>
            <AlertTriangle color={Theme.danger} size={20} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/search')} activeOpacity={0.8}>
          <GlassCard style={{ padding: 14, marginBottom: 22, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, marginHorizontal: 6 }}>🔍</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 14, flex: 1, paddingHorizontal: 8 }}>{t('home.search_placeholder')}</Text>
          </GlassCard>
        </TouchableOpacity>

        {/* Quick actions */}
        <Text style={styles.section}>{t('home.quick_actions')}</Text>
        <View style={styles.quickGrid}>
          <QuickCard icon={<Pill color={Theme.accent} size={22} />} title={t('home.order_medicine')} onPress={() => router.push('/(tabs)/search')} />
          <QuickCard icon={<Stethoscope color={Theme.primary} size={22} />} title={t('home.book_doctor')} onPress={() => router.push('/doctors' as any)} />
          <QuickCard icon={<FileText color={Theme.purple} size={22} />} title={t('home.upload_prescription')} onPress={() => router.push('/(tabs)/health')} />
          <QuickCard icon={<AlertTriangle color={Theme.danger} size={22} />} title={t('home.emergency')} onPress={() => router.push('/emergency')} danger />
        </View>

        {/* Categories */}
        <Text style={styles.section}>{t('home.categories')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} style={{ marginBottom: 18 }}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity key={c.key} onPress={() => router.push(`/(tabs)/search?cat=${c.key}` as any)} style={[styles.catChip, { borderColor: c.color + '60' }]}>
              <Text style={{ fontSize: 22 }}>{c.icon}</Text>
              <Text style={[styles.catLabel, { color: c.color }]}>{t(`cat.${c.key}`)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Popular */}
        <Text style={styles.section}>{t('home.popular_medicines')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} style={{ marginBottom: 18 }}>
          {popular.map((m) => (
            <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.popCard}>
              <Text style={{ fontSize: 36, textAlign: 'center', marginBottom: 8 }}>💊</Text>
              <Text numberOfLines={2} style={styles.popName}>{m.name_ar}</Text>
              <Text style={styles.popPrice}>{m.price} {t('common.currency')}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pharmacies */}
        <Text style={styles.section}>{t('home.featured_pharmacies')}</Text>
        <View style={{ gap: 10 }}>
          {pharmacies.map((p) => (
            <GlassCard key={p.id} style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
              <View style={[styles.pharmAvatar, { backgroundColor: 'rgba(170,240,209,0.15)' }]}><Text style={{ fontSize: 26 }}>🏥</Text></View>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 15 }}>{p.name_ar}</Text>
                <Text style={{ color: Theme.textMuted, fontSize: 12, marginTop: 2 }}>{p.district} • {p.city}</Text>
              </View>
              <View style={{ alignItems: isRTL() ? 'flex-start' : 'flex-end' }}>
                <Text style={{ color: Theme.warning, fontWeight: '800' }}>★ {p.rating}</Text>
                <Text style={{ color: Theme.textSubtle, fontSize: 10, marginTop: 2 }}>{p.has_own_drivers ? '🛵 توصيل' : ''}</Text>
              </View>
            </GlassCard>
          ))}
        </View>
      </ScrollView>
    </ScreenGradient>
  );
}

function QuickCard({ icon, title, onPress, danger }: { icon: React.ReactNode; title: string; onPress: () => void; danger?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ width: '47%' }}>
      <GlassCard style={{ padding: 18, minHeight: 100, alignItems: 'center', justifyContent: 'center', borderColor: danger ? 'rgba(248,113,113,0.4)' : Theme.border }}>
        <View style={{ marginBottom: 8 }}>{icon}</View>
        <Text style={{ color: Theme.text, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>{title}</Text>
      </GlassCard>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  greet: { color: Theme.textMuted, fontSize: 13 },
  userName: { color: Theme.text, fontWeight: '900', fontSize: 22, marginTop: 2 },
  emergencyDot: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(248,113,113,0.12)', borderWidth: 1, borderColor: 'rgba(248,113,113,0.4)', alignItems: 'center', justifyContent: 'center' },
  section: { color: Theme.text, fontWeight: '800', fontSize: 15, marginBottom: 10, marginTop: 6 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 22 },
  catChip: { width: 96, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', borderRadius: Theme.r, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.05)' },
  catLabel: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  popCard: { width: 130, padding: 12, borderRadius: Theme.r, borderWidth: 1, borderColor: Theme.border, backgroundColor: 'rgba(255,255,255,0.05)' },
  popName: { color: Theme.text, fontSize: 12, fontWeight: '700', minHeight: 32 },
  popPrice: { color: Theme.accent, fontWeight: '900', fontSize: 14, marginTop: 6 },
  pharmAvatar: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
