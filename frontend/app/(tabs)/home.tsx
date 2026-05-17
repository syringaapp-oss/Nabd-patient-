import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, AlertTriangle, Pill, Stethoscope, Video, FlaskConical, Scan, Building2, Home as HomeIcon, Sparkles, Calendar, Heart } from 'lucide-react-native';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { useApp } from '@/src/contexts/AppContext';
import { api } from '@/src/api/client';

/**
 * Patient HOME — Unified Healthcare Super-App entry point.
 * Pharmacy is the only ACTIVE service; the rest are listed as "coming soon" — they
 * remain visible as part of the unified product identity (Careem/Uber for Healthcare).
 */
const SERVICES = [
  { key: 'pharmacy', icon: Pill, color: '#0EA5E9', route: '/(tabs)/search', active: true },
  { key: 'doctor', icon: Stethoscope, color: '#10B981', route: '/coming-soon?svc=doctor', active: false },
  { key: 'video', icon: Video, color: '#8B5CF6', route: '/coming-soon?svc=video', active: false },
  { key: 'lab', icon: FlaskConical, color: '#F59E0B', route: '/coming-soon?svc=lab', active: false },
  { key: 'radiology', icon: Scan, color: '#EC4899', route: '/coming-soon?svc=radiology', active: false },
  { key: 'hospital', icon: Building2, color: '#06B6D4', route: '/coming-soon?svc=hospital', active: false },
  { key: 'home_care', icon: HomeIcon, color: '#84CC16', route: '/coming-soon?svc=home_care', active: false },
  { key: 'ai', icon: Sparkles, color: '#A78BFA', route: '/coming-soon?svc=ai', active: false },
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
    } finally { setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  return (
    <ScreenGradient>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100, paddingHorizontal: 18 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={Theme.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greet}>{t('home.hello')} 👋</Text>
            <Text style={styles.userName} numberOfLines={1}>{user?.full_name || ''}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/emergency')} style={styles.emergencyDot}>
            <AlertTriangle color={Theme.danger} size={20} />
          </TouchableOpacity>
        </View>

        {/* Hero — Healthcare super-app vision */}
        <GlassCard style={styles.heroBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{t('home.hero_title')}</Text>
            <Text style={styles.heroSub}>{t('home.hero_sub')}</Text>
          </View>
          <View style={styles.heroIcon}><Heart color="#fff" size={28} /></View>
        </GlassCard>

        {/* Search bar */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/search')} activeOpacity={0.85}>
          <GlassCard style={{ padding: 14, marginBottom: 22, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, marginHorizontal: 6 }}>🔍</Text>
            <Text style={{ color: Theme.textMuted, fontSize: 14, flex: 1, paddingHorizontal: 8 }}>{t('home.search_placeholder')}</Text>
          </GlassCard>
        </TouchableOpacity>

        {/* Healthcare Services Grid — unified app identity */}
        <Text style={styles.section}>{t('home.services')}</Text>
        <View style={styles.servicesGrid}>
          {SERVICES.map((s) => {
            const Icon = s.icon;
            return (
              <TouchableOpacity key={s.key} onPress={() => router.push(s.route as any)} activeOpacity={0.85} style={{ width: '23%' }}>
                <View style={[styles.svcTile, { backgroundColor: '#fff', borderColor: Theme.borderSoft, opacity: s.active ? 1 : 0.85 }]}>
                  <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: s.color + '15', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon color={s.color} size={22} />
                  </View>
                  <Text numberOfLines={1} style={[styles.svcLabel, { color: Theme.text }]}>{t(`svc.${s.key}.name`)}</Text>
                  {!s.active && <View style={styles.soonDot}><Text style={styles.soonText}>{t('svc.coming_soon')}</Text></View>}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Popular medicines (since Pharmacy is the active priority) */}
        <View style={{ flexDirection: isRTL() ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <Text style={styles.section}>{t('home.popular_medicines')}</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/search')}><Text style={{ color: Theme.primary, fontWeight: '800', fontSize: 12 }}>{t('common.next')} →</Text></TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} style={{ marginBottom: 18 }}>
          {popular.map((m) => (
            <TouchableOpacity key={m.id} onPress={() => router.push(`/product/${m.id}` as any)} style={styles.popCard}>
              <Text style={{ fontSize: 38, textAlign: 'center', marginBottom: 8 }}>💊</Text>
              <Text numberOfLines={2} style={styles.popName}>{m.name_ar}</Text>
              <Text style={styles.popPrice}>{m.price} {t('common.currency')}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* My orders quick link */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/health')} activeOpacity={0.85}>
          <GlassCard style={[styles.bottomCard, { borderColor: Theme.primarySoft, backgroundColor: Theme.primarySoft + '70' }]}>
            <Calendar color={Theme.primary} size={22} />
            <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14, marginHorizontal: 12, flex: 1 }}>{t('home.my_orders')}</Text>
            <Text style={{ color: Theme.primary, fontSize: 22 }}>‹</Text>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>
    </ScreenGradient>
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
  servicesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: '2.6%' as any, rowGap: 10, marginBottom: 22 },
  svcTile: { padding: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, minHeight: 110 },
  svcLabel: { fontSize: 11, fontWeight: '800', marginTop: 8, textAlign: 'center' },
  soonDot: { marginTop: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(245,158,11,0.12)' },
  soonText: { color: '#D97706', fontSize: 9, fontWeight: '800' },
  popCard: { width: 140, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: Theme.borderSoft, backgroundColor: '#fff' },
  popName: { color: Theme.text, fontSize: 12, fontWeight: '700', minHeight: 32 },
  popPrice: { color: Theme.primary, fontWeight: '900', fontSize: 14, marginTop: 6 },
  bottomCard: { padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
});
