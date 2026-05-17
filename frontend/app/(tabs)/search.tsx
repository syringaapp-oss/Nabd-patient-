import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenGradient } from '@/src/components/ScreenGradient';
import { GlassCard } from '@/src/components/GlassCard';
import { EmptyState, ErrorState } from '@/src/components/States';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Theme } from '@/src/theme';
import { t, isRTL } from '@/src/i18n';
import { api } from '@/src/api/client';
import { useApp } from '@/src/contexts/AppContext';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ cat?: string }>();
  const router = useRouter();
  const { addToCart } = useApp();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [cat, setCat] = useState<string>(params.cat || '');

  const load = async () => {
    setLoading(true); setErr(null);
    try { setItems(await api.medicines.list(q, cat)); }
    catch (e: any) { setErr(e?.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [cat]);
  useEffect(() => { const id = setTimeout(load, 350); return () => clearTimeout(id); /* eslint-disable-next-line */ }, [q]);

  const cats = useMemo(() => ['', 'medications', 'vitamins', 'skincare', 'baby', 'personal_care', 'medical_devices'], []);

  return (
    <ScreenGradient>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 18 }}>
        <Text style={styles.title}>{t('search.title')}</Text>
        <GlassCard style={{ padding: 8, marginTop: 12, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
          <Text style={{ fontSize: 18, marginHorizontal: 8 }}>🔍</Text>
          <TextInput style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]} placeholder={t('home.search_placeholder')} placeholderTextColor={Theme.textSubtle} value={q} onChangeText={setQ} />
        </GlassCard>
        <FlatList
          horizontal showsHorizontalScrollIndicator={false}
          data={cats}
          keyExtractor={(c) => c || 'all'}
          contentContainerStyle={{ gap: 8, paddingVertical: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => setCat(item)} style={[styles.catChip, cat === item && styles.catActive]}>
              <Text style={[styles.catText, cat === item && { color: Theme.bg }]}>{item ? t(`cat.${item}`) : 'Hot'}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
      {loading ? (
        <View style={{ paddingTop: 40, alignItems: 'center' }}><ActivityIndicator color={Theme.primary} /></View>
      ) : err ? (
        <ErrorState message={err} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState icon="🔍" title={t('search.no_results')} subtitle={q || ''} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 100, gap: 10 }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => router.push(`/product/${item.id}` as any)} activeOpacity={0.85}>
              <GlassCard style={{ padding: 14, flexDirection: isRTL() ? 'row-reverse' : 'row', alignItems: 'center' }}>
                <View style={{ width: 60, height: 60, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(34,211,238,0.1)' }}>
                  <Text style={{ fontSize: 30 }}>💊</Text>
                </View>
                <View style={{ flex: 1, marginHorizontal: 12 }}>
                  <Text style={{ color: Theme.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{item.name_ar}</Text>
                  {!!item.active_ingredient && <Text style={{ color: Theme.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={1}>{item.active_ingredient}</Text>}
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                    {item.requires_prescription && <View style={styles.pill}><Text style={styles.pillText}>{t('med.prescription_required')}</Text></View>}
                    {!item.verified && <View style={[styles.pill, { backgroundColor: 'rgba(251,191,36,0.15)' }]}><Text style={[styles.pillText, { color: Theme.warning }]}>{t('med.unverified')}</Text></View>}
                  </View>
                </View>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <Text style={{ color: Theme.accent, fontWeight: '900', fontSize: 15 }}>{item.price}</Text>
                  <TouchableOpacity onPress={() => addToCart({ medicine_id: item.id, name_ar: item.name_ar, name_en: item.name_en, price: item.price, qty: 1, image: item.image })} style={styles.addBtn}>
                    <Text style={{ color: Theme.bg, fontWeight: '900', fontSize: 18 }}>+</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: Theme.text, fontWeight: '900', fontSize: 24 },
  input: { flex: 1, color: Theme.text, fontSize: 14, paddingVertical: 8 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Theme.border, backgroundColor: 'rgba(255,255,255,0.04)' },
  catActive: { backgroundColor: Theme.accent, borderColor: Theme.accent },
  catText: { color: Theme.textMuted, fontSize: 12, fontWeight: '700' },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(248,113,113,0.15)' },
  pillText: { color: Theme.danger, fontSize: 10, fontWeight: '700' },
  addBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: Theme.accent, alignItems: 'center', justifyContent: 'center' },
});
